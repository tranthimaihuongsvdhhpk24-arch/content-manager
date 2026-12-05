import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

// Gắn token vào mọi request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Hết phiên đăng nhập → về trang đăng nhập
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config.url.includes('/auth/login')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// Lấy thông báo lỗi tiếng Việt từ backend
export const errorMessage = (err) =>
  err.response?.data?.message || 'Không kết nối được máy chủ, hãy kiểm tra backend đã chạy chưa';

export default api;
