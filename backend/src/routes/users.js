const router = require('express').Router();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { requireRole } = require('../middleware/auth');
const { wrap, HttpError } = require('../utils');

const FIELDS = 'id, full_name, email, role, is_active, is_approved, created_at';

// GET /api/users/options — danh sách rút gọn để chọn người phụ trách (mọi vai trò)
router.get('/options', wrap(async (req, res) => {
  const [rows] = await pool.query(
    'SELECT id, full_name FROM users WHERE is_active = TRUE AND is_approved = TRUE ORDER BY full_name'
  );
  res.json(rows);
}));

// Các API còn lại chỉ dành cho Admin
router.use(requireRole('admin'));

// GET /api/users — tài khoản chờ duyệt xếp lên đầu
router.get('/', wrap(async (req, res) => {
  const [rows] = await pool.query(`SELECT ${FIELDS} FROM users ORDER BY is_approved, id`);
  res.json(rows);
}));

// POST /api/users/:id/approve — duyệt tài khoản tự đăng ký
router.post('/:id/approve', wrap(async (req, res) => {
  const [result] = await pool.query(
    'UPDATE users SET is_approved = TRUE WHERE id = ? AND is_approved = FALSE', [req.params.id]
  );
  if (!result.affectedRows) throw new HttpError(404, 'Không có tài khoản chờ duyệt này');
  const [rows] = await pool.query(`SELECT ${FIELDS} FROM users WHERE id = ?`, [req.params.id]);
  res.json(rows[0]);
}));

// DELETE /api/users/:id/reject — từ chối (xóa) tài khoản đang chờ duyệt
router.delete('/:id/reject', wrap(async (req, res) => {
  const [result] = await pool.query(
    'DELETE FROM users WHERE id = ? AND is_approved = FALSE', [req.params.id]
  );
  if (!result.affectedRows) throw new HttpError(404, 'Không có tài khoản chờ duyệt này');
  res.json({ message: 'Đã từ chối đăng ký' });
}));

// POST /api/users
router.post('/', wrap(async (req, res) => {
  const { full_name, email, password, role = 'editor' } = req.body;
  if (!full_name || !email || !password) {
    throw new HttpError(400, 'Vui lòng nhập họ tên, email và mật khẩu');
  }
  if (password.length < 6) throw new HttpError(400, 'Mật khẩu phải có ít nhất 6 ký tự');
  if (!['admin', 'editor'].includes(role)) throw new HttpError(400, 'Vai trò không hợp lệ');

  const [exists] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
  if (exists.length) throw new HttpError(409, 'Email đã được sử dụng');

  const hash = await bcrypt.hash(password, 10);
  const [result] = await pool.query(
    'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
    [full_name, email, hash, role]
  );
  const [rows] = await pool.query(`SELECT ${FIELDS} FROM users WHERE id = ?`, [result.insertId]);
  res.status(201).json(rows[0]);
}));

// PUT /api/users/:id — sửa thông tin, đổi vai trò, khóa/mở khóa, đặt lại mật khẩu
router.put('/:id', wrap(async (req, res) => {
  const id = Number(req.params.id);
  const { full_name, email, role, is_active, password } = req.body;

  if (id === req.user.id && (is_active === false || role === 'editor')) {
    throw new HttpError(400, 'Không thể tự khóa hoặc tự hạ quyền tài khoản của chính mình');
  }

  const sets = [];
  const values = [];
  if (full_name !== undefined) { sets.push('full_name = ?'); values.push(full_name); }
  if (email !== undefined) { sets.push('email = ?'); values.push(email); }
  if (role !== undefined) {
    if (!['admin', 'editor'].includes(role)) throw new HttpError(400, 'Vai trò không hợp lệ');
    sets.push('role = ?'); values.push(role);
  }
  if (is_active !== undefined) { sets.push('is_active = ?'); values.push(Boolean(is_active)); }
  if (password) {
    if (password.length < 6) throw new HttpError(400, 'Mật khẩu phải có ít nhất 6 ký tự');
    sets.push('password_hash = ?'); values.push(await bcrypt.hash(password, 10));
  }
  if (!sets.length) throw new HttpError(400, 'Không có thông tin nào để cập nhật');

  const [result] = await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, [...values, id]);
  if (!result.affectedRows) throw new HttpError(404, 'Không tìm thấy người dùng');

  const [rows] = await pool.query(`SELECT ${FIELDS} FROM users WHERE id = ?`, [id]);
  res.json(rows[0]);
}));

module.exports = router;
