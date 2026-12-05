const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const pool = require('../config/db');
const { wrap, HttpError } = require('../utils');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MAX_SIZE_MB = 100;
const ALLOWED_EXT = [
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg',
  '.mp4', '.mov', '.webm', '.mp3',
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt',
  '.zip', '.rar', '.psd', '.ai',
];

// Tên file tiếng Việt bị multer đọc theo latin1 → đổi lại sang UTF-8
const originalName = (file) => Buffer.from(file.originalname, 'latin1').toString('utf8');

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: MAX_SIZE_MB * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_EXT.includes(ext)) cb(null, true);
    else cb(new HttpError(400, `Không hỗ trợ file ${ext || 'không có đuôi'}`));
  },
});

// Bọc multer để trả lỗi tiếng Việt
const uploadSingle = (req, res, next) =>
  upload.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return next(new HttpError(400, `File vượt quá ${MAX_SIZE_MB} MB`));
    return next(err);
  });

const removeFile = (storedName) =>
  fs.promises.unlink(path.join(UPLOAD_DIR, storedName)).catch(() => {});

// POST /api/attachments/content/:contentId  (form-data, trường "file")
router.post('/content/:contentId', uploadSingle, wrap(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Chưa chọn file');
  const [rows] = await pool.query('SELECT id, created_by, assignee_id FROM contents WHERE id = ?', [req.params.contentId]);
  const content = rows[0];
  const allowed = content && (req.user.role === 'admin' || content.created_by === req.user.id
                              || content.assignee_id === req.user.id);
  if (!allowed) {
    await removeFile(req.file.filename);
    throw new HttpError(content ? 403 : 404, content ? 'Bạn không phụ trách bài này' : 'Không tìm thấy bài');
  }

  const [result] = await pool.query(
    `INSERT INTO attachments (content_id, file_name, stored_name, mime_type, size, uploaded_by)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [content.id, originalName(req.file), req.file.filename, req.file.mimetype, req.file.size, req.user.id]
  );
  const [att] = await pool.query('SELECT * FROM attachments WHERE id = ?', [result.insertId]);
  res.status(201).json(att[0]);
}));

// DELETE /api/attachments/:id — Admin hoặc người đã tải lên
router.delete('/:id', wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM attachments WHERE id = ?', [req.params.id]);
  const att = rows[0];
  if (!att) throw new HttpError(404, 'Không tìm thấy file');
  if (req.user.role !== 'admin' && att.uploaded_by !== req.user.id) {
    throw new HttpError(403, 'Bạn chỉ được xóa file do mình tải lên');
  }
  await pool.query('DELETE FROM attachments WHERE id = ?', [att.id]);
  await removeFile(att.stored_name);
  res.json({ message: 'Đã xóa file' });
}));

module.exports = router;
module.exports.UPLOAD_DIR = UPLOAD_DIR;
module.exports.removeFile = removeFile;
