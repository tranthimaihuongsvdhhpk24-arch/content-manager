import { useState } from 'react';
import { App, Button, Image, List, Popconfirm, Space, Typography, Upload } from 'antd';
import { DeleteOutlined, FileOutlined, PaperClipOutlined, UploadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import api, { errorMessage } from '../api';
import { useAuth } from '../auth';

// Giống quy định ở backend/src/routes/attachments.js
export const MAX_SIZE_MB = 100;
export const ALLOWED_EXT = [
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg',
  '.mp4', '.mov', '.webm', '.mp3',
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt',
  '.zip', '.rar', '.psd', '.ai',
];

const isImage = (a) => a.mime_type.startsWith('image/');
// .mov thường chỉ xem được trên Safari, nên chỉ phát trực tiếp mp4 và webm
const isVideo = (a) => ['video/mp4', 'video/webm'].includes(a.mime_type);
const fileUrl = (a) => `/uploads/${a.stored_name}`;
const sizeText = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

// Danh sách file đính kèm của một bài: ảnh hiện dạng lưới xem trước, file khác dạng danh sách
export default function Attachments({ content, canUpload, onChanged }) {
  const { message } = App.useApp();
  const { user } = useAuth();
  const [uploading, setUploading] = useState(false);
  const items = content.attachments || [];
  const images = items.filter(isImage);
  const videos = items.filter(isVideo);
  const others = items.filter((a) => !isImage(a) && !isVideo(a));

  const upload = async ({ file }) => {
    const body = new FormData();
    body.append('file', file);
    setUploading(true);
    try {
      await api.post(`/attachments/content/${content.id}`, body);
      message.success(`Đã tải lên ${file.name}`);
      onChanged();
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const remove = async (a) => {
    try {
      await api.delete(`/attachments/${a.id}`);
      message.success('Đã xóa file');
      onChanged();
    } catch (err) {
      message.error(errorMessage(err));
    }
  };

  const canDelete = (a) => user.role === 'admin' || a.uploaded_by === user.id;

  const deleteButton = (a) => canDelete(a) && (
    <Popconfirm title="Xóa file này?" okText="Xóa" cancelText="Hủy" onConfirm={() => remove(a)}>
      <Button size="small" type="text" danger icon={<DeleteOutlined />} />
    </Popconfirm>
  );

  return (
    <div>
      {canUpload && (
        <Upload customRequest={upload} showUploadList={false} multiple accept={ALLOWED_EXT.join(',')}>
          <Button icon={<UploadOutlined />} loading={uploading}>Tải ảnh / video / file (tối đa {MAX_SIZE_MB} MB)</Button>
        </Upload>
      )}

      {!items.length && (
        <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>
          <PaperClipOutlined /> Chưa có file đính kèm
        </Typography.Paragraph>
      )}

      {images.length > 0 && (
        <Image.PreviewGroup>
          <Space wrap style={{ marginTop: 12 }}>
            {images.map((a) => (
              <div key={a.id} style={{ textAlign: 'center', width: 104 }}>
                <Image src={fileUrl(a)} width={104} height={80} style={{ objectFit: 'cover', borderRadius: 6 }} />
                <div style={{ display: 'flex', alignItems: 'center', fontSize: 11 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}
                        title={a.file_name}>{a.file_name}</span>
                  {deleteButton(a)}
                </div>
              </div>
            ))}
          </Space>
        </Image.PreviewGroup>
      )}

      {videos.length > 0 && (
        <div style={{ marginTop: 12 }}>
          {videos.map((a) => (
            <div key={a.id} style={{ marginBottom: 12 }}>
              <video src={fileUrl(a)} controls preload="metadata"
                     style={{ width: '100%', maxHeight: 320, borderRadius: 8, background: '#000' }} />
              <div style={{ display: 'flex', alignItems: 'center', fontSize: 12, color: '#71717a' }}>
                <span style={{ flex: 1 }}>{a.file_name} · {sizeText(a.size)}</span>
                {deleteButton(a)}
              </div>
            </div>
          ))}
        </div>
      )}

      {others.length > 0 && (
        <List size="small" style={{ marginTop: 12 }} dataSource={others}
              renderItem={(a) => (
                <List.Item actions={[deleteButton(a)].filter(Boolean)}>
                  <List.Item.Meta
                    avatar={<FileOutlined style={{ fontSize: 20 }} />}
                    title={<a href={fileUrl(a)} target="_blank" rel="noreferrer" download={a.file_name}>{a.file_name}</a>}
                    description={`${sizeText(a.size)} · ${a.uploaded_by_name} · ${dayjs(a.created_at).format('HH:mm DD/MM')}`}
                  />
                </List.Item>
              )} />
      )}
    </div>
  );
}
