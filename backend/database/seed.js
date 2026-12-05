// Tạo dữ liệu mẫu. Chạy sau schema.sql:  npm run seed   (xóa dữ liệu cũ!)
// Tài khoản: admin@demo.com / 123456 · lan@demo.com, minh@demo.com, hoa@demo.com / 123456
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../src/config/db');

// Ngày cách hôm nay n ngày, dạng YYYY-MM-DD (theo giờ máy)
const day = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const ORDER = ['idea', 'in_progress', 'review', 'approved', 'published'];

async function main() {
  await pool.query('SET FOREIGN_KEY_CHECKS = 0');
  for (const t of ['ai_suggestions', 'attachments', 'status_logs', 'contents', 'channels', 'users']) {
    await pool.query(`TRUNCATE TABLE ${t}`);
  }
  await pool.query('SET FOREIGN_KEY_CHECKS = 1');

  const hash = await bcrypt.hash('123456', 10);
  const users = [
    ['Nguyễn Quản Trị', 'admin@demo.com', 'admin'],
    ['Trần Thị Lan', 'lan@demo.com', 'editor'],
    ['Lê Văn Minh', 'minh@demo.com', 'editor'],
    ['Phạm Thu Hoa', 'hoa@demo.com', 'editor'],
  ];
  for (const [name, email, role] of users) {
    await pool.query(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [name, email, hash, role]
    );
  }
  // Một tài khoản tự đăng ký đang chờ Admin duyệt, để demo chức năng duyệt
  await pool.query(
    'INSERT INTO users (full_name, email, password_hash, role, is_approved) VALUES (?, ?, ?, ?, FALSE)',
    ['Võ Thành Nam', 'nam@demo.com', hash, 'editor']
  );

  const channels = [
    ['Facebook', '#1877f2'],
    ['TikTok', '#111111'],
    ['YouTube', '#ff0000'],
    ['Website', '#16a34a'],
  ];
  for (const [name, color] of channels) {
    await pool.query('INSERT INTO channels (name, color) VALUES (?, ?)', [name, color]);
  }

  // [tiêu đề, kênh, định dạng, trạng thái, người phụ trách, ngày đăng, deadline, tùy chọn]
  // Ngày tính so với hôm nay. Tùy chọn: late = gửi duyệt trễ hạn, rejected = từng bị trả bài
  const contents = [
    // Tháng trước
    ['Mở bán bộ sưu tập thu đông', 1, 'post', 'published', 2, -26, -28, {}],
    ['Behind the scenes: quay quảng cáo cà phê', 2, 'video', 'published', 3, -24, -25, { late: true }],
    ['Podcast tập 12: nghề sáng tạo nội dung', 3, 'video', 'published', 4, -22, -24, {}],
    ['Bài SEO: chọn agency truyền thông', 4, 'post', 'published', 2, -19, -21, { rejected: true }],
    ['Minigame tri ân 20/11', 1, 'image', 'published', 3, -16, -17, { late: true }],
    ['Recap workshop nhiếp ảnh', 2, 'video', 'published', 4, -14, -15, {}],
    // Gần đây
    ['Review quán cà phê sách mới ở Quận 3', 1, 'post', 'published', 2, -10, -12, {}],
    ['Hậu trường buổi chụp lookbook mùa đông', 2, 'video', 'published', 3, -8, -9, { late: true }],
    ['5 mẹo quay video bằng điện thoại', 3, 'video', 'published', 4, -6, -8, { rejected: true }],
    ['Xu hướng màu sắc thiết kế 2027', 4, 'post', 'published', 2, -4, -6, {}],
    ['Giới thiệu đội ngũ sản xuất', 1, 'image', 'published', 3, -2, -3, {}],
    ['Thử thách 7 ngày sống xanh', 2, 'video', 'approved', 4, 1, -1, { late: true }],
    ['Infographic: thói quen xem video của Gen Z', 1, 'image', 'approved', 2, 2, 0, {}],
    ['Phỏng vấn nhà sáng lập startup trà sữa', 3, 'video', 'review', 3, 3, 1, {}],
    ['Top 10 địa điểm check-in dịp Noel', 1, 'post', 'review', 4, 4, 2, {}],
    ['Cách viết caption thu hút', 4, 'post', 'review', 2, 5, 2, { rejected: true }],
    ['Vlog một ngày làm editor', 2, 'video', 'in_progress', 3, 5, -1, {}],
    ['Mini series: Sài Gòn về đêm (tập 1)', 3, 'video', 'in_progress', 4, 7, 4, {}],
    ['Bộ ảnh sản phẩm khách hàng A', 1, 'image', 'in_progress', 2, 6, -2, {}],
    ['Recap sự kiện cuối năm', 4, 'post', 'in_progress', 3, 9, 6, {}],
    ['Trend âm thanh TikTok tháng 12', 2, 'video', 'in_progress', 2, 8, 5, {}],
    // Sắp tới
    ['Countdown năm mới 2027', 2, 'video', 'idea', 4, 26, 22, {}],
    ['Tổng kết 2026 bằng con số', 1, 'image', 'idea', 3, 25, 20, {}],
    ['Hướng dẫn dựng video ngắn với CapCut', 3, 'video', 'idea', 2, 14, 10, {}],
    ['Bài PR cho khách hàng B', 4, 'post', 'idea', null, 18, 14, {}],
    ['Livestream giao lưu cùng KOL', 1, 'video', 'idea', 4, 21, 16, {}],
  ];

  const addLog = (contentId, from, to, by, comment, offset, hour) =>
    pool.query(
      'INSERT INTO status_logs (content_id, from_status, to_status, changed_by, comment, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [contentId, from, to, by, comment, `${day(Math.min(offset, 0))} ${hour}:00:00`]
    );

  for (const [title, channel, format, status, assignee, pub, dl, opt] of contents) {
    const [res] = await pool.query(
      `INSERT INTO contents (title, body, hashtags, format, status, channel_id, assignee_id,
                             created_by, publish_date, deadline, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
      [title, `Nội dung chi tiết cho "${title}".`, '#noidung #truyenthong', format, status,
       channel, assignee, day(pub), day(dl), `${day(Math.min(dl - 6, 0))} 09:00:00`]
    );
    const id = res.insertId;
    const who = assignee || 1;

    // Lịch sử có ngày thật: gửi duyệt 1 ngày trước deadline, hoặc 2 ngày sau nếu trễ
    const reviewDay = opt.late ? dl + 2 : dl - 1;
    const steps = ORDER.slice(0, ORDER.indexOf(status) + 1);
    let prev = null;
    for (const [i, s] of steps.entries()) {
      const offset = reviewDay + (i - 2);
      if (s === 'review' && opt.rejected) {
        // Gửi duyệt → bị trả bài → sửa và gửi lại
        await addLog(id, prev, 'review', who, null, offset - 1, '10');
        await addLog(id, 'review', 'in_progress', 1, 'Caption chưa có lời kêu gọi hành động, bổ sung giúp mình nhé', offset - 1, '15');
        await addLog(id, 'in_progress', 'review', who, null, offset, '11');
      } else {
        await addLog(id, prev, s, s === 'approved' ? 1 : who, prev ? null : 'Tạo bài', offset, s === 'idea' ? '09' : '14');
      }
      prev = s;
    }
  }

  console.log(`Đã tạo ${users.length} tài khoản, ${channels.length} kênh, ${contents.length} bài mẫu.`);
  console.log('Đăng nhập: admin@demo.com / 123456');
  await pool.end();
}

main().catch(async (err) => {
  console.error('Lỗi khi tạo dữ liệu mẫu:', err.message);
  await pool.end();
  process.exit(1);
});
