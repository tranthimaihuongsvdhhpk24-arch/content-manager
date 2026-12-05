const router = require('express').Router();
const pool = require('../config/db');
const { requireRole } = require('../middleware/auth');
const { wrap, HttpError } = require('../utils');

// GET /api/channels
router.get('/', wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM channels ORDER BY id');
  res.json(rows);
}));

// POST /api/channels (Admin)
router.post('/', requireRole('admin'), wrap(async (req, res) => {
  const { name, color = '#1677ff' } = req.body;
  if (!name) throw new HttpError(400, 'Vui lòng nhập tên kênh');
  const [result] = await pool.query('INSERT INTO channels (name, color) VALUES (?, ?)', [name, color]);
  res.status(201).json({ id: result.insertId, name, color });
}));

// PUT /api/channels/:id (Admin)
router.put('/:id', requireRole('admin'), wrap(async (req, res) => {
  const { name, color } = req.body;
  if (!name) throw new HttpError(400, 'Vui lòng nhập tên kênh');
  const [result] = await pool.query(
    'UPDATE channels SET name = ?, color = COALESCE(?, color) WHERE id = ?',
    [name, color || null, req.params.id]
  );
  if (!result.affectedRows) throw new HttpError(404, 'Không tìm thấy kênh');
  const [rows] = await pool.query('SELECT * FROM channels WHERE id = ?', [req.params.id]);
  res.json(rows[0]);
}));

// DELETE /api/channels/:id (Admin) — chỉ xóa được kênh chưa có bài
router.delete('/:id', requireRole('admin'), wrap(async (req, res) => {
  const [used] = await pool.query('SELECT COUNT(*) AS n FROM contents WHERE channel_id = ?', [req.params.id]);
  if (used[0].n > 0) throw new HttpError(409, `Kênh đang có ${used[0].n} bài, không thể xóa`);
  const [result] = await pool.query('DELETE FROM channels WHERE id = ?', [req.params.id]);
  if (!result.affectedRows) throw new HttpError(404, 'Không tìm thấy kênh');
  res.json({ message: 'Đã xóa kênh' });
}));

module.exports = router;
