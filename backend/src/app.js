require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./config/db');
const { requireAuth } = require('./middleware/auth');

const app = express();
app.use(cors());
app.use(express.json());

// Kiểm tra server và kết nối CSDL
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', database: err.message });
  }
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', requireAuth, require('./routes/users'));
app.use('/api/channels', requireAuth, require('./routes/channels'));
app.use('/api/contents', requireAuth, require('./routes/contents'));
app.use('/api/ai', requireAuth, require('./routes/ai'));
app.use('/api/stats', requireAuth, require('./routes/stats'));
app.use('/api/reports', requireAuth, require('./routes/reports'));

const attachments = require('./routes/attachments');
app.use('/api/attachments', requireAuth, attachments);
// File đính kèm: tên file là chuỗi ngẫu nhiên nên khó đoán
app.use('/uploads', express.static(attachments.UPLOAD_DIR));

app.use((req, res) => res.status(404).json({ message: 'API không tồn tại' }));

// Xử lý lỗi chung
app.use((err, req, res, next) => {
  if (err.status) return res.status(err.status).json({ message: err.message });
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Dữ liệu bị trùng' });
  if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({ message: 'Kênh hoặc người phụ trách không tồn tại' });
  }
  console.error(err);
  res.status(500).json({ message: 'Lỗi máy chủ, vui lòng thử lại' });
});

if (!process.env.JWT_SECRET) {
  console.error('Thiếu JWT_SECRET trong file .env');
  process.exit(1);
}

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend đang chạy tại http://localhost:${PORT}`));
