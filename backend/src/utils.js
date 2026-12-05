// Bọc hàm async để lỗi tự chuyển tới middleware xử lý lỗi của Express
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Lỗi có mã HTTP, ném ra trong route để trả về thông báo cho người dùng
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

module.exports = { wrap, HttpError };
