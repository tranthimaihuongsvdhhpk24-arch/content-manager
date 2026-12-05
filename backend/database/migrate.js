// Cập nhật CSDL đang có lên phiên bản mới mà không xóa dữ liệu.  Chạy: npm run db:migrate
// Chạy nhiều lần cũng không sao.
require('dotenv').config();
const pool = require('../src/config/db');

const MIGRATIONS = [
  {
    name: 'Tạo bảng attachments (đính kèm file)',
    sql: `CREATE TABLE IF NOT EXISTS attachments (
      id          INT AUTO_INCREMENT PRIMARY KEY,
      content_id  INT NOT NULL,
      file_name   VARCHAR(255) NOT NULL,
      stored_name VARCHAR(255) NOT NULL,
      mime_type   VARCHAR(100) NOT NULL,
      size        INT NOT NULL,
      uploaded_by INT NOT NULL,
      created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_att_content FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE CASCADE,
      CONSTRAINT fk_att_user    FOREIGN KEY (uploaded_by) REFERENCES users(id)
    )`,
  },
  {
    name: 'Mở rộng cột ai_suggestions.result để lưu kế hoạch dài',
    sql: 'ALTER TABLE ai_suggestions MODIFY result MEDIUMTEXT NOT NULL',
  },
  {
    name: 'Thêm cột users.is_approved (tài khoản tự đăng ký chờ duyệt)',
    // Chỉ thêm khi cột chưa có (chạy đúng trên cả MySQL lẫn MariaDB của XAMPP)
    skipIf: () => columnExists('users', 'is_approved'),
    sql: 'ALTER TABLE users ADD COLUMN is_approved BOOLEAN NOT NULL DEFAULT TRUE AFTER is_active',
  },
];

async function columnExists(table, column) {
  const [rows] = await pool.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  return rows.length > 0;
}

async function main() {
  for (const m of MIGRATIONS) {
    if (m.skipIf && (await m.skipIf())) {
      console.log('–', m.name, '(đã có, bỏ qua)');
      continue;
    }
    await pool.query(m.sql);
    console.log('✓', m.name);
  }
  console.log('Cập nhật CSDL xong.');
  await pool.end();
}

main().catch(async (err) => {
  console.error('Lỗi khi cập nhật CSDL:', err.message);
  await pool.end();
  process.exit(1);
});
