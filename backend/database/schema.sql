-- Hệ thống quản lý sản xuất nội dung đa kênh
-- Chạy: mysql -u root -p < database/schema.sql

DROP DATABASE IF EXISTS content_manager;
CREATE DATABASE content_manager CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE content_manager;

CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('admin','editor') NOT NULL DEFAULT 'editor',
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  is_approved   BOOLEAN NOT NULL DEFAULT TRUE,  -- FALSE = tự đăng ký, chờ Admin duyệt
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE channels (
  id    INT AUTO_INCREMENT PRIMARY KEY,
  name  VARCHAR(50) NOT NULL UNIQUE,
  color VARCHAR(7) NOT NULL DEFAULT '#1677ff'
);

CREATE TABLE contents (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  title        VARCHAR(255) NOT NULL,
  body         TEXT,
  hashtags     VARCHAR(255),
  format       ENUM('post','video','image') NOT NULL DEFAULT 'post',
  status       ENUM('idea','in_progress','review','approved','published') NOT NULL DEFAULT 'idea',
  channel_id   INT NOT NULL,
  assignee_id  INT,
  created_by   INT NOT NULL,
  publish_date DATE,
  deadline     DATE,
  note         TEXT,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_contents_channel  FOREIGN KEY (channel_id)  REFERENCES channels(id),
  CONSTRAINT fk_contents_assignee FOREIGN KEY (assignee_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_contents_creator  FOREIGN KEY (created_by)  REFERENCES users(id),
  INDEX idx_contents_status (status),
  INDEX idx_contents_deadline (deadline)
);

CREATE TABLE status_logs (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  content_id  INT NOT NULL,
  from_status VARCHAR(20),
  to_status   VARCHAR(20) NOT NULL,
  changed_by  INT NOT NULL,
  comment     TEXT,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_logs_content FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE CASCADE,
  CONSTRAINT fk_logs_user    FOREIGN KEY (changed_by) REFERENCES users(id)
);

CREATE TABLE attachments (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  content_id  INT NOT NULL,
  file_name   VARCHAR(255) NOT NULL,  -- tên gốc người dùng tải lên
  stored_name VARCHAR(255) NOT NULL,  -- tên file lưu trong thư mục uploads
  mime_type   VARCHAR(100) NOT NULL,
  size        INT NOT NULL,           -- byte
  uploaded_by INT NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_att_content FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE CASCADE,
  CONSTRAINT fk_att_user    FOREIGN KEY (uploaded_by) REFERENCES users(id)
);

CREATE TABLE ai_suggestions (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  content_id INT NULL,
  user_id    INT NOT NULL,
  prompt     TEXT NOT NULL,
  result     MEDIUMTEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ai_content FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE SET NULL,
  CONSTRAINT fk_ai_user    FOREIGN KEY (user_id)    REFERENCES users(id)
);
