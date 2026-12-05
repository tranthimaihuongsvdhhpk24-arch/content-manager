const router = require('express').Router();
const pool = require('../config/db');
const { wrap } = require('../utils');

// GET /api/stats — Admin xem toàn hệ thống, Editor xem bài của mình
router.get('/', wrap(async (req, res) => {
  const mine = req.user.role !== 'admin';
  const scope = mine ? 'WHERE (c.assignee_id = ? OR c.created_by = ?)' : '';
  const scopeAnd = mine ? 'AND (c.assignee_id = ? OR c.created_by = ?)' : '';
  const params = mine ? [req.user.id, req.user.id] : [];

  const [[totals]] = await pool.query(
    `SELECT COUNT(*) AS total,
            SUM(c.status = 'published') AS published,
            SUM(c.status = 'review') AS waiting_review,
            SUM(c.deadline < CURDATE() AND c.status NOT IN ('approved','published')) AS overdue
     FROM contents c ${scope}`,
    params
  );
  const [byStatus] = await pool.query(
    `SELECT c.status, COUNT(*) AS count FROM contents c ${scope} GROUP BY c.status`,
    params
  );
  const [byChannel] = await pool.query(
    `SELECT ch.name AS channel, ch.color, COUNT(c.id) AS count
     FROM channels ch LEFT JOIN contents c ON c.channel_id = ch.id ${scopeAnd}
     GROUP BY ch.id ORDER BY ch.id`,
    params
  );
  const [upcoming] = await pool.query(
    `SELECT c.id, c.title, c.status, c.deadline, ch.name AS channel_name
     FROM contents c JOIN channels ch ON ch.id = c.channel_id
     WHERE c.status NOT IN ('approved','published') AND c.deadline IS NOT NULL ${scopeAnd}
     ORDER BY c.deadline LIMIT 5`,
    params
  );

  let pendingUsers = 0;
  if (!mine) {
    const [[p]] = await pool.query('SELECT COUNT(*) AS n FROM users WHERE is_approved = FALSE');
    pendingUsers = Number(p.n) || 0;
  }

  res.json({
    pending_users: pendingUsers,
    total: Number(totals.total) || 0,
    published: Number(totals.published) || 0,
    waiting_review: Number(totals.waiting_review) || 0,
    overdue: Number(totals.overdue) || 0,
    byStatus,
    byChannel,
    upcoming,
  });
}));

module.exports = router;
