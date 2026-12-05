const router = require('express').Router();
const pool = require('../config/db');
const { wrap, HttpError } = require('../utils');

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

// GET /api/reports/performance?from=YYYY-MM-DD&to=YYYY-MM-DD
// Hiệu suất theo người phụ trách, tính trên các bài có deadline trong khoảng thời gian.
// Đúng hạn = lần gửi duyệt đầu tiên không muộn hơn deadline.
// Admin xem mọi người, Editor chỉ xem của mình.
router.get('/performance', wrap(async (req, res) => {
  const { from, to } = req.query;
  if (!isDate(from) || !isDate(to)) throw new HttpError(400, 'Khoảng thời gian không hợp lệ');
  if (from > to) throw new HttpError(400, 'Ngày bắt đầu phải trước ngày kết thúc');

  const mine = req.user.role !== 'admin';
  const [rows] = await pool.query(
    `SELECT u.id, u.full_name,
            COUNT(c.id) AS total,
            COALESCE(SUM(c.status = 'published'), 0) AS published,
            COALESCE(SUM(fr.first_review IS NOT NULL AND DATE(fr.first_review) <= c.deadline), 0) AS on_time,
            COALESCE(SUM(fr.first_review IS NOT NULL AND DATE(fr.first_review) > c.deadline), 0) AS late,
            COALESCE(SUM(fr.first_review IS NULL AND c.deadline < CURDATE()), 0) AS overdue,
            COALESCE(SUM(fr.first_review IS NULL AND c.deadline >= CURDATE()), 0) AS pending,
            COALESCE(SUM(rj.n), 0) AS rejections
     FROM users u
     LEFT JOIN contents c ON c.assignee_id = u.id AND c.deadline BETWEEN ? AND ?
     LEFT JOIN (SELECT content_id, MIN(created_at) AS first_review
                FROM status_logs WHERE to_status = 'review' GROUP BY content_id) fr ON fr.content_id = c.id
     LEFT JOIN (SELECT content_id, COUNT(*) AS n
                FROM status_logs WHERE from_status = 'review' AND to_status = 'in_progress'
                GROUP BY content_id) rj ON rj.content_id = c.id
     WHERE ${mine ? 'u.id = ?' : 'u.is_active = TRUE'}
     GROUP BY u.id, u.full_name
     ORDER BY u.full_name`,
    mine ? [from, to, req.user.id] : [from, to]
  );

  const people = rows
    .map((r) => {
      const n = (k) => Number(r[k]) || 0;
      const due = n('on_time') + n('late') + n('overdue'); // số bài đã tới hạn hoặc đã nộp
      return {
        id: r.id,
        full_name: r.full_name,
        total: n('total'),
        published: n('published'),
        on_time: n('on_time'),
        late: n('late'),
        overdue: n('overdue'),
        pending: n('pending'),
        rejections: n('rejections'),
        on_time_rate: due ? Math.round((n('on_time') / due) * 100) : null,
      };
    })
    .filter((p) => mine || p.total > 0);

  const sum = (k) => people.reduce((s, p) => s + p[k], 0);
  const due = sum('on_time') + sum('late') + sum('overdue');
  res.json({
    from,
    to,
    people,
    summary: {
      total: sum('total'),
      published: sum('published'),
      on_time: sum('on_time'),
      late: sum('late'),
      overdue: sum('overdue'),
      rejections: sum('rejections'),
      on_time_rate: due ? Math.round((sum('on_time') / due) * 100) : null,
    },
  });
}));

module.exports = router;
