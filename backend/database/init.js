// Tạo cơ sở dữ liệu từ schema.sql mà không cần lệnh mysql.  Chạy: npm run db:init
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function main() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await conn.query(sql);
  await conn.end();
  console.log('Đã tạo cơ sở dữ liệu content_manager. Tiếp theo chạy: npm run seed');
}

main().catch((err) => {
  if (err.code === 'ECONNREFUSED') {
    console.error('Không kết nối được MySQL. Hãy bật MySQL (XAMPP Control Panel → MySQL → Start).');
  } else if (err.code === 'ER_ACCESS_DENIED_ERROR') {
    console.error('Sai tài khoản hoặc mật khẩu MySQL. Kiểm tra DB_USER và DB_PASSWORD trong file .env.');
  } else {
    console.error('Lỗi:', err.message);
  }
  process.exit(1);
});
