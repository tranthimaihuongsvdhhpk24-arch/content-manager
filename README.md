# Hệ thống quản lý sản xuất nội dung đa kênh tích hợp AI

## Yêu cầu
- Node.js 18 trở lên (`node -v`)
- MySQL 8 (hoặc XAMPP đã bật MySQL)
- VS Code

## Chạy backend (lần đầu)

Mở thư mục `content-manager` bằng VS Code, mở Terminal (Ctrl + `) rồi chạy lần lượt:

```bash
cd backend
npm install
```

**1. Tạo file cấu hình**

Sao chép `.env.example` thành `.env` (cùng thư mục `backend`). Nếu MySQL có mật khẩu, điền vào `DB_PASSWORD`.
`AI_API_KEY` có thể để trống: hệ thống sẽ trả gợi ý mẫu.

**2. Tạo cơ sở dữ liệu** (MySQL phải đang chạy)

```bash
npm run db:init
```

Cách khác: mở http://localhost/phpmyadmin → tab **SQL** → dán nội dung `database/schema.sql` → **Go**.

**3. Tạo dữ liệu mẫu**

```bash
npm run seed
```

**4. Chạy server**

```bash
npm run dev
```

Mở http://localhost:5000/api/health, thấy `"database":"connected"` là thành công.

## Chạy frontend

Giữ nguyên Terminal đang chạy backend. Mở **Terminal thứ hai** trong VS Code (bấm dấu **+** ở khung Terminal), rồi chạy:

```bash
cd frontend
npm install
npm run dev
```

Mở http://localhost:5173 và đăng nhập bằng tài khoản mẫu bên dưới.

Mỗi lần làm việc sau này chỉ cần: bật MySQL → `npm run dev` ở `backend` → `npm run dev` ở `frontend`.

## Cập nhật lên phiên bản 1.1 (AI nâng cao, đính kèm file, báo cáo)

Tắt cả hai server (Ctrl + C), giải nén bản mới đè lên thư mục cũ (file `.env` được giữ nguyên), rồi chạy:

```bash
cd backend
npm install
npm run db:migrate
npm run seed
npm run dev
```

`npm run seed` xóa dữ liệu cũ và tạo lại dữ liệu mẫu có lịch sử theo ngày, để trang Báo cáo có số liệu. Bỏ qua lệnh này nếu muốn giữ dữ liệu đã nhập.

Ở Terminal thứ hai:

```bash
cd frontend
npm install
npm run dev
```

File đính kèm được lưu trong `backend/uploads`.

## Cập nhật lên phiên bản 1.2 (đăng ký, hồ sơ, đổi mật khẩu)

Không có thư viện mới. Ở thư mục `backend` chạy:

```bash
npm run db:migrate
npm run seed
```

`npm run seed` không bắt buộc. Nếu chạy, dữ liệu mẫu sẽ có thêm một tài khoản đang chờ duyệt để demo.

## Tài khoản mẫu (mật khẩu đều là `123456`)
| Email | Vai trò |
| --- | --- |
| admin@demo.com | Admin |
| lan@demo.com | Editor |
| minh@demo.com | Editor |
| hoa@demo.com | Editor |
| nam@demo.com | Editor, đang chờ duyệt (không đăng nhập được cho tới khi Admin duyệt) |

## Tài khoản và phân quyền
- Nhân viên tự đăng ký ở trang **Đăng ký**. Tài khoản luôn là Editor và ở trạng thái chờ duyệt.
- Admin duyệt hoặc từ chối ở menu **Người dùng** (tab Chờ duyệt). Dashboard của Admin báo khi có tài khoản chờ duyệt.
- Mọi người sửa họ tên, email và đổi mật khẩu ở **Hồ sơ cá nhân** (bấm vào tên ở góc trên bên phải).

## Danh sách API
| Phương thức | Đường dẫn | Chức năng | Quyền |
| --- | --- | --- | --- |
| POST | /api/auth/login | Đăng nhập | Tất cả |
| POST | /api/auth/register | Tự đăng ký (chờ duyệt) | Tất cả |
| GET | /api/auth/me | Người đang đăng nhập | Đã đăng nhập |
| PUT | /api/auth/profile | Sửa họ tên, email của mình | Đã đăng nhập |
| PUT | /api/auth/password | Đổi mật khẩu | Đã đăng nhập |
| POST | /api/users/:id/approve | Duyệt tài khoản | Admin |
| DELETE | /api/users/:id/reject | Từ chối tài khoản chờ duyệt | Admin |
| GET | /api/users/options | Danh sách chọn người phụ trách | Đã đăng nhập |
| GET, POST | /api/users | Xem, thêm người dùng | Admin |
| PUT | /api/users/:id | Sửa, khóa, đặt lại mật khẩu | Admin |
| GET | /api/channels | Danh sách kênh | Đã đăng nhập |
| POST, PUT, DELETE | /api/channels(/:id) | Quản lý kênh | Admin |
| GET | /api/contents?status=&channel=&assignee=&q=&mine=1 | Danh sách bài có lọc | Đã đăng nhập |
| GET | /api/contents/:id | Chi tiết + lịch sử trạng thái | Đã đăng nhập |
| POST | /api/contents | Tạo bài | Đã đăng nhập |
| PUT, DELETE | /api/contents/:id | Sửa, xóa bài | Admin hoặc chủ bài |
| PATCH | /api/contents/:id/status | Chuyển trạng thái | Theo quy trình |
| POST | /api/ai/suggest | AI gợi ý tiêu đề, caption, hashtag | Đã đăng nhập |
| POST | /api/ai/script | AI viết kịch bản video chia cảnh | Đã đăng nhập |
| POST | /api/ai/plan | AI lập kế hoạch nội dung cả tháng | Đã đăng nhập |
| POST | /api/ai/plan/apply | Thêm hàng loạt bài từ kế hoạch | Đã đăng nhập |
| POST | /api/ai/review | AI chấm điểm và viết lại caption | Đã đăng nhập |
| GET | /api/ai/history | Lịch sử dùng AI | Đã đăng nhập |
| POST | /api/attachments/content/:id | Tải file đính kèm (form-data, trường `file`) | Admin hoặc chủ bài |
| DELETE | /api/attachments/:id | Xóa file đính kèm | Admin hoặc người tải lên |
| GET | /api/stats | Thống kê dashboard | Đã đăng nhập |
| GET | /api/reports/performance?from=&to= | Hiệu suất theo nhân viên | Admin: tất cả · Editor: của mình |

## Quy trình trạng thái
Ý tưởng → Đang sản xuất → Chờ duyệt → Đã duyệt → Đã đăng

- Người phụ trách (hoặc Admin) chuyển bài tới "Chờ duyệt".
- Chỉ Admin được duyệt, hoặc trả bài về "Đang sản xuất" (bắt buộc ghi lý do).
- Mọi lần chuyển trạng thái đều được ghi vào `status_logs`.

## Lỗi thường gặp
| Lỗi | Cách sửa |
| --- | --- |
| `ECONNREFUSED 127.0.0.1:3306` | MySQL chưa chạy: bật MySQL trong XAMPP |
| `Access denied for user 'root'` | Sai `DB_PASSWORD` trong `.env` |
| `Unknown database 'content_manager'` | Chưa chạy `schema.sql` |
| `Thiếu JWT_SECRET` | Chưa tạo file `.env` |
