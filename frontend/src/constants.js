// Thứ tự và nhãn tiếng Việt của các trạng thái
export const STATUSES = [
  { value: 'idea', label: 'Ý tưởng', color: 'default' },
  { value: 'in_progress', label: 'Đang sản xuất', color: 'processing' },
  { value: 'review', label: 'Chờ duyệt', color: 'warning' },
  { value: 'approved', label: 'Đã duyệt', color: 'cyan' },
  { value: 'published', label: 'Đã đăng', color: 'success' },
];

export const STATUS_MAP = Object.fromEntries(STATUSES.map((s) => [s.value, s]));

export const FORMATS = [
  { value: 'post', label: 'Bài viết' },
  { value: 'video', label: 'Video' },
  { value: 'image', label: 'Hình ảnh' },
];

export const FORMAT_MAP = Object.fromEntries(FORMATS.map((f) => [f.value, f.label]));

// Giống quy tắc ở backend (routes/contents.js): owner = Admin hoặc người tạo / phụ trách
export const TRANSITIONS = {
  idea: [{ to: 'in_progress', who: 'owner', label: 'Bắt đầu sản xuất' }],
  in_progress: [
    { to: 'review', who: 'owner', label: 'Gửi duyệt' },
    { to: 'idea', who: 'owner', label: 'Về ý tưởng' },
  ],
  review: [
    { to: 'approved', who: 'admin', label: 'Duyệt bài' },
    { to: 'in_progress', who: 'admin', label: 'Trả bài', reject: true },
  ],
  approved: [{ to: 'published', who: 'owner', label: 'Đánh dấu đã đăng' }],
  published: [],
};

export function isOwner(user, content) {
  return user.role === 'admin' || content.created_by === user.id || content.assignee_id === user.id;
}

// Các bước chuyển mà người dùng hiện tại được phép làm với bài này
export function allowedTransitions(user, content) {
  return (TRANSITIONS[content.status] || []).filter((t) =>
    t.who === 'admin' ? user.role === 'admin' : isOwner(user, content)
  );
}
