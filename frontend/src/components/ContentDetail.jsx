import { useEffect, useState } from 'react';
import { Button, Descriptions, Divider, Drawer, Space, Spin, Tag, Timeline, Typography } from 'antd';
import { EditOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import api from '../api';
import { useAuth } from '../auth';
import { FORMAT_MAP, STATUS_MAP, allowedTransitions, isOwner } from '../constants';
import { ChannelTag, StatusTag } from './common';
import useStatusChange from './useStatusChange';
import Attachments from './Attachments';

const fmt = (d) => (d ? dayjs(d).format('DD/MM/YYYY') : '—');

// Ngăn kéo xem chi tiết bài: thông tin, nút chuyển trạng thái, lịch sử
export default function ContentDetail({ contentId, onClose, onEdit, onChanged }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);

  const load = () => api.get(`/contents/${contentId}`).then((r) => setData(r.data));

  useEffect(() => {
    setData(null);
    if (contentId) load();
  }, [contentId]); // eslint-disable-line react-hooks/exhaustive-deps

  const { change, modal } = useStatusChange(() => { load(); onChanged?.(); });

  const actions = data ? allowedTransitions(user, data) : [];

  return (
    <Drawer open={!!contentId} onClose={onClose} width={560} title="Chi tiết bài"
            extra={data && isOwner(user, data) && (data.status !== 'published' || user.role === 'admin') && (
              <Button icon={<EditOutlined />} onClick={() => onEdit(data)}>Sửa</Button>
            )}>
      {!data ? <Spin /> : (
        <>
          <Typography.Title level={4} style={{ marginTop: 0 }}>{data.title}</Typography.Title>
          <Space wrap style={{ marginBottom: 16 }}>
            <StatusTag status={data.status} />
            <ChannelTag name={data.channel_name} color={data.channel_color} />
            <Tag>{FORMAT_MAP[data.format]}</Tag>
            {!!data.is_overdue && <Tag color="red">Quá hạn</Tag>}
          </Space>

          {actions.length > 0 && (
            <Space wrap style={{ marginBottom: 16 }}>
              {actions.map((t) => (
                <Button key={t.to} type={t.reject ? 'default' : 'primary'} danger={t.reject}
                        onClick={() => change(data, t)}>
                  {t.label}
                </Button>
              ))}
            </Space>
          )}

          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label="Người phụ trách">{data.assignee_name || '—'}</Descriptions.Item>
            <Descriptions.Item label="Người tạo">{data.creator_name}</Descriptions.Item>
            <Descriptions.Item label="Deadline">{fmt(data.deadline)}</Descriptions.Item>
            <Descriptions.Item label="Ngày đăng dự kiến">{fmt(data.publish_date)}</Descriptions.Item>
            <Descriptions.Item label="Caption / kịch bản">
              <span style={{ whiteSpace: 'pre-wrap' }}>{data.body || '—'}</span>
            </Descriptions.Item>
            <Descriptions.Item label="Hashtag">{data.hashtags || '—'}</Descriptions.Item>
            <Descriptions.Item label="Ghi chú">{data.note || '—'}</Descriptions.Item>
          </Descriptions>

          <Divider orientation="left">File đính kèm ({data.attachments?.length || 0})</Divider>
          <Attachments content={data} canUpload={isOwner(user, data)}
                       onChanged={() => { load(); onChanged?.(); }} />

          <Divider orientation="left">Lịch sử trạng thái</Divider>
          <Timeline
            items={data.logs.map((l) => ({
              color: l.from_status === 'review' && l.to_status === 'in_progress' ? 'red' : 'blue',
              children: (
                <>
                  <div>
                    <b>{l.changed_by_name}</b>{' '}
                    {l.from_status
                      ? <>chuyển từ {STATUS_MAP[l.from_status]?.label} sang <b>{STATUS_MAP[l.to_status]?.label}</b></>
                      : 'tạo bài'}
                  </div>
                  {l.comment && l.from_status && <div style={{ color: '#cf1322' }}>Lý do: {l.comment}</div>}
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {dayjs(l.created_at).format('HH:mm DD/MM/YYYY')}
                  </Typography.Text>
                </>
              ),
            }))}
          />
        </>
      )}
      {modal}
    </Drawer>
  );
}
