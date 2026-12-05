const router = require('express').Router();
const pool = require('../config/db');
const { wrap, HttpError } = require('../utils');
const { removeFile } = require('./attachments');

const STATUSES = ['idea', 'in_progress', 'review', 'approved', 'published'];
const FORMATS = ['post', 'video', 'image'];

// Quy tắc chuyển trạng thái: từ trạng thái nào được sang trạng thái nào, ai được làm
// owner = Admin hoặc người tạo / người phụ trách bài
const TRANSITIONS = {
  idea:        { in_progress: 'owner' },
  in_progress: { review: 'owner', idea: 'owner' },
  review:      { approved: 'admin', in_progress: 'admin' }, // in_progress = trả bài về
  approved:    { published: 'owner' },
  published:   {},
};

const SELECT_CONTENT = `
  SELECT c.*, ch.name AS channel_name, ch.color AS channel_color,
         a.full_name AS assignee_name, u.full_name AS creator_name,
         (c.deadline < CURDATE() AND c.status NOT IN ('approved','published')) AS is_overdue,
         (SELECT COUNT(*) FROM attachments t WHERE t.content_id = c.id) AS attachment_count
  FROM contents c
  JOIN channels ch ON ch.id = c.channel_id
  LEFT JOIN users a ON a.id = c.assignee_id
  JOIN users u ON u.id = c.created_by`;

function isOwner(user, content) {
  return user.role === 'admin' || content.created_by === user.id || content.assignee_id === user.id;
}

async function findContent(id) {
  const [rows] = await pool.query(`${SELECT_CONTENT} WHERE c.id = ?`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Không tìm thấy bài');
  return rows[0];
}

function validate(body, partial = false) {
  const { title, channel_id, format, deadline, publish_date } = body;
  if (!partial || title !== undefined) {
    if (!title || !String(title).trim()) throw new HttpError(400, 'Vui lòng nhập tiêu đề');
  }
  if (!partial || channel_id !== undefined) {
    if (!channel_id) throw new HttpError(400, 'Vui lòng chọn kênh');
  }
  if (format !== undefined && !FORMATS.includes(format)) throw new HttpError(400, 'Định dạng không hợp lệ');
  if (deadline && publish_date && deadline > publish_date) {
    throw new HttpError(400, 'Deadline phải trước hoặc bằng ngày đăng dự kiến');
  }
}

// GET /api/contents?status=&channel=&assignee=&q=&mine=1
router.get('/', wrap(async (req, res) => {
  const { status, channel, assignee, q, mine, from, to } = req.query;
  const where = [];
  const values = [];
  if (status) { where.push('c.status = ?'); values.push(status); }
  if (channel) { where.push('c.channel_id = ?'); values.push(channel); }
  if (assignee) { where.push('c.assignee_id = ?'); values.push(assignee); }
  if (q) { where.push('c.title LIKE ?'); values.push(`%${q}%`); }
  if (mine === '1') {
    where.push('(c.assignee_id = ? OR c.created_by = ?)');
    values.push(req.user.id, req.user.id);
  }
  if (from) { where.push('c.publish_date >= ?'); values.push(from); }
  if (to) { where.push('c.publish_date <= ?'); values.push(to); }

  const sql = `${SELECT_CONTENT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
               ORDER BY c.publish_date IS NULL, c.publish_date, c.id DESC`;
  const [rows] = await pool.query(sql, values);
  res.json(rows);
}));

// GET /api/contents/:id — chi tiết kèm lịch sử trạng thái
router.get('/:id', wrap(async (req, res) => {
  const content = await findContent(req.params.id);
  const [logs] = await pool.query(
    `SELECT l.*, u.full_name AS changed_by_name
     FROM status_logs l JOIN users u ON u.id = l.changed_by
     WHERE l.content_id = ? ORDER BY l.created_at DESC, l.id DESC`,
    [req.params.id]
  );
  const [attachments] = await pool.query(
    `SELECT t.*, u.full_name AS uploaded_by_name
     FROM attachments t JOIN users u ON u.id = t.uploaded_by
     WHERE t.content_id = ? ORDER BY t.id`,
    [req.params.id]
  );
  res.json({ ...content, logs, attachments });
}));

// POST /api/contents
router.post('/', wrap(async (req, res) => {
  validate(req.body);
  const {
    title, body = null, hashtags = null, format = 'post', channel_id,
    assignee_id = req.user.id, publish_date = null, deadline = null, note = null,
  } = req.body;

  const [result] = await pool.query(
    `INSERT INTO contents (title, body, hashtags, format, channel_id, assignee_id, created_by,
                           publish_date, deadline, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [title.trim(), body, hashtags, format, channel_id, assignee_id || null, req.user.id,
     publish_date || null, deadline || null, note]
  );
  await pool.query(
    'INSERT INTO status_logs (content_id, from_status, to_status, changed_by, comment) VALUES (?, NULL, ?, ?, ?)',
    [result.insertId, 'idea', req.user.id, 'Tạo bài']
  );
  res.status(201).json(await findContent(result.insertId));
}));

// PUT /api/contents/:id — sửa nội dung (không đổi trạng thái ở đây)
router.put('/:id', wrap(async (req, res) => {
  const content = await findContent(req.params.id);
  if (!isOwner(req.user, content)) throw new HttpError(403, 'Bạn chỉ được sửa bài của mình');
  if (content.status === 'published' && req.user.role !== 'admin') {
    throw new HttpError(400, 'Bài đã đăng, chỉ Admin được sửa');
  }
  validate(req.body, true);

  const allowed = ['title', 'body', 'hashtags', 'format', 'channel_id', 'assignee_id',
                   'publish_date', 'deadline', 'note'];
  const sets = [];
  const values = [];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      sets.push(`${key} = ?`);
      values.push(req.body[key] === '' ? null : req.body[key]);
    }
  }
  if (!sets.length) throw new HttpError(400, 'Không có thông tin nào để cập nhật');
  await pool.query(`UPDATE contents SET ${sets.join(', ')} WHERE id = ?`, [...values, req.params.id]);
  res.json(await findContent(req.params.id));
}));

// DELETE /api/contents/:id
router.delete('/:id', wrap(async (req, res) => {
  const content = await findContent(req.params.id);
  if (req.user.role !== 'admin' && content.created_by !== req.user.id) {
    throw new HttpError(403, 'Bạn chỉ được xóa bài do mình tạo');
  }
  if (content.status === 'published' && req.user.role !== 'admin') {
    throw new HttpError(400, 'Bài đã đăng, chỉ Admin được xóa');
  }
  const [files] = await pool.query('SELECT stored_name FROM attachments WHERE content_id = ?', [req.params.id]);
  await pool.query('DELETE FROM contents WHERE id = ?', [req.params.id]);
  await Promise.all(files.map((f) => removeFile(f.stored_name)));
  res.json({ message: 'Đã xóa bài' });
}));

// PATCH /api/contents/:id/status — chuyển trạng thái theo quy trình duyệt
router.patch('/:id/status', wrap(async (req, res) => {
  const { status, comment = null } = req.body;
  if (!STATUSES.includes(status)) throw new HttpError(400, 'Trạng thái không hợp lệ');

  const content = await findContent(req.params.id);
  const rule = TRANSITIONS[content.status][status];
  if (!rule) {
    throw new HttpError(400, `Không thể chuyển từ "${content.status}" sang "${status}"`);
  }
  if (rule === 'admin' && req.user.role !== 'admin') {
    throw new HttpError(403, 'Chỉ Admin được duyệt hoặc trả bài');
  }
  if (rule === 'owner' && !isOwner(req.user, content)) {
    throw new HttpError(403, 'Bạn không phụ trách bài này');
  }
  const isReject = content.status === 'review' && status === 'in_progress';
  if (isReject && !(comment && comment.trim())) {
    throw new HttpError(400, 'Vui lòng nhập lý do khi trả bài');
  }

  await pool.query('UPDATE contents SET status = ? WHERE id = ?', [status, req.params.id]);
  await pool.query(
    'INSERT INTO status_logs (content_id, from_status, to_status, changed_by, comment) VALUES (?, ?, ?, ?, ?)',
    [req.params.id, content.status, status, req.user.id, comment]
  );
  res.json(await findContent(req.params.id));
}));

module.exports = router;
module.exports.TRANSITIONS = TRANSITIONS;
