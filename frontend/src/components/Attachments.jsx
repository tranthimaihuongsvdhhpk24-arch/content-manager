import { useState } from 'react';
import { App, Button, Image, List, Popconfirm, Space, Typography, Upload } from 'antd';
import { DeleteOutlined, FileOutlined, PaperClipOutlined, UploadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import api, { errorMessage } from '../api';
import { useAuth } from '../auth';

const isImage = (a) => a.mime_type.startsWith('image/');
const fileUrl = (a) => `/uploads/${a.stored_name}`;
const sizeText = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

// Danh sách file đính kèm của một bài: ảnh hiện dạng lưới xem trước, file khác dạng danh sách
export default function Attachments({ content, canUpload, onChanged }) {
  const { message } = App.useApp();
  const { user } = useAuth();
  const [uploading, setUploading] = useState(false);
  const items = content.attachments || [];
  const images = items.filter(isImage);
  const others = items.filter((a) => !isImage(a));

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
        <Upload customRequest={upload} showUploadList={false} multiple>
          <Button icon={<UploadOutlined />} loading={uploading}>Tải file lên (tối đa 20 MB)</Button>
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
