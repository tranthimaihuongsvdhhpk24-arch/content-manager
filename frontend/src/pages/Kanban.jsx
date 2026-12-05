import { useCallback, useEffect, useState } from 'react';
import { App, Badge, Card, Space, Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import api, { errorMessage } from '../api';
import { useAuth } from '../auth';
import { STATUSES, allowedTransitions } from '../constants';
import { ChannelTag, useLookups } from '../components/common';
import ContentDetail from '../components/ContentDetail';
import ContentForm from '../components/ContentForm';
import useStatusChange from '../components/useStatusChange';

// Bảng Kanban: kéo thẻ sang cột khác để đổi trạng thái (chỉ các bước được phép)
export default function Kanban() {
  const { message } = App.useApp();
  const { user } = useAuth();
  const { channels, users } = useLookups();
  const [rows, setRows] = useState([]);
  const [dragging, setDragging] = useState(null);
  const [over, setOver] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [editing, setEditing] = useState(null);

  const load = useCallback(() => {
    api.get('/contents').then((r) => setRows(r.data)).catch((err) => message.error(errorMessage(err)));
  }, [message]);

  useEffect(() => { load(); }, [load]);

  const { change, modal } = useStatusChange(load);

  const onDrop = (status) => {
    setOver(null);
    const card = dragging;
    setDragging(null);
    if (!card || card.status === status) return;
    const t = allowedTransitions(user, card).find((x) => x.to === status);
    if (!t) {
      message.warning('Không thể chuyển bài sang cột này (sai quy trình hoặc không đủ quyền)');
      return;
    }
    change(card, t);
  };

  return (
    <>
      <Typography.Title level={4} style={{ marginTop: 0 }}>Bảng Kanban</Typography.Title>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(220px, 1fr))', gap: 12, overflowX: 'auto' }}>
        {STATUSES.map((s) => {
          const cards = rows.filter((r) => r.status === s.value);
          return (
            <div key={s.value}
                 onDragOver={(e) => { e.preventDefault(); setOver(s.value); }}
                 onDragLeave={() => setOver(null)}
                 onDrop={() => onDrop(s.value)}
                 style={{ background: over === s.value ? '#ede9fe' : '#efeff5', borderRadius: 10,
                          padding: 10, minHeight: 400, transition: 'background .15s' }}>
              <Space style={{ marginBottom: 10 }}>
                <b>{s.label}</b>
                <Badge count={cards.length} showZero color="#a1a1aa" />
              </Space>
              {cards.map((c) => (
                <Card key={c.id} size="small" hoverable draggable
                      onDragStart={() => setDragging(c)}
                      onClick={() => setDetailId(c.id)}
                      style={{ marginBottom: 8, cursor: 'grab',
                               borderLeft: `4px solid ${c.channel_color}` }}>
                  <div style={{ fontWeight: 500, marginBottom: 6 }}>{c.title}</div>
                  <Space size={4} wrap>
                    <ChannelTag name={c.channel_name} color={c.channel_color} />
                    {!!c.is_overdue && <Tag color="red">Quá hạn</Tag>}
                  </Space>
                  <div style={{ fontSize: 12, color: '#71717a', marginTop: 6 }}>
                    {c.assignee_name || 'Chưa giao'}
                    {c.deadline && ` · hạn ${dayjs(c.deadline).format('DD/MM')}`}
                  </div>
                </Card>
              ))}
            </div>
          );
        })}
      </div>
      {modal}
      <ContentDetail contentId={detailId} onClose={() => setDetailId(null)} onChanged={load}
                     onEdit={(c) => { setEditing(c); setDetailId(null); }} />
      <ContentForm open={!!editing} content={editing} channels={channels} users={users}
                   onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
    </>
  );
}
