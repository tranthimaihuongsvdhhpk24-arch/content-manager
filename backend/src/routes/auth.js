const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { wrap, HttpError } = require('../utils');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const publicUser = (u) => ({ id: u.id, full_name: u.full_name, email: u.email, role: u.role });

// POST /api/auth/login
router.post('/login', wrap(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new HttpError(400, 'Vui lòng nhập email và mật khẩu');

  const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [String(email).trim()]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new HttpError(401, 'Email hoặc mật khẩu không đúng');
  }
  if (!user.is_approved) throw new HttpError(403, 'Tài khoản đang chờ Admin duyệt, vui lòng quay lại sau');
  if (!user.is_active) throw new HttpError(403, 'Tài khoản đã bị khóa');

  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  });
  res.json({ token, user: publicUser(user) });
}));

// POST /api/auth/register — tự đăng ký, vai trò Editor, chờ Admin duyệt
router.post('/register', wrap(async (req, res) => {
  const full_name = String(req.body.full_name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const { password } = req.body;
  if (!full_name) throw new HttpError(400, 'Vui lòng nhập họ tên');
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Email không hợp lệ');
  if (!password || password.length < 6) throw new HttpError(400, 'Mật khẩu phải có ít nhất 6 ký tự');

  const [exists] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
  if (exists.length) throw new HttpError(409, 'Email đã được sử dụng');

  await pool.query(
    `INSERT INTO users (full_name, email, password_hash, role, is_approved)
     VALUES (?, ?, ?, 'editor', FALSE)`,
    [full_name, email, await bcrypt.hash(password, 10)]
  );
  res.status(201).json({ message: 'Đăng ký thành công. Tài khoản sẽ dùng được sau khi Admin duyệt.' });
}));

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => res.json(publicUser(req.user)));

// PUT /api/auth/profile — tự sửa họ tên, email
router.put('/profile', requireAuth, wrap(async (req, res) => {
  const full_name = String(req.body.full_name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!full_name) throw new HttpError(400, 'Vui lòng nhập họ tên');
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Email không hợp lệ');

  const [dup] = await pool.query('SELECT id FROM users WHERE email = ? AND id <> ?', [email, req.user.id]);
  if (dup.length) throw new HttpError(409, 'Email đã được sử dụng');

  await pool.query('UPDATE users SET full_name = ?, email = ? WHERE id = ?', [full_name, email, req.user.id]);
  res.json(publicUser({ ...req.user, full_name, email }));
}));

// PUT /api/auth/password — đổi mật khẩu, phải nhập đúng mật khẩu hiện tại
router.put('/password', requireAuth, wrap(async (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password) throw new HttpError(400, 'Vui lòng nhập đủ mật khẩu hiện tại và mật khẩu mới');
  if (new_password.length < 6) throw new HttpError(400, 'Mật khẩu mới phải có ít nhất 6 ký tự');
  if (new_password === current_password) throw new HttpError(400, 'Mật khẩu mới phải khác mật khẩu hiện tại');

  const [rows] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!(await bcrypt.compare(current_password, rows[0].password_hash))) {
    throw new HttpError(400, 'Mật khẩu hiện tại không đúng');
  }
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(new_password, 10), req.user.id]);
  res.json({ message: 'Đã đổi mật khẩu' });
}));

module.exports = router;
