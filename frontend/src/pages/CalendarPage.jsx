import { useEffect, useState } from 'react';
import { App, Calendar, Card, Typography } from 'antd';
import api, { errorMessage } from '../api';
import { STATUS_MAP } from '../constants';
import { useLookups } from '../components/common';
import ContentDetail from '../components/ContentDetail';
import ContentForm from '../components/ContentForm';

// Lịch đăng: mỗi ô ngày hiện các bài có ngày đăng dự kiến hôm đó
export default function CalendarPage() {
  const { message } = App.useApp();
  const { channels, users } = useLookups();
  const [rows, setRows] = useState([]);
  const [detailId, setDetailId] = useState(null);
  const [editing, setEditing] = useState(null);

  const load = () =>
    api.get('/contents').then((r) => setRows(r.data)).catch((err) => message.error(errorMessage(err)));

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cellRender = (date, info) => {
    if (info.type !== 'date') return info.originNode;
    const key = date.format('YYYY-MM-DD');
    const items = rows.filter((r) => r.publish_date === key);
    return (
      <div>
        {items.map((c) => (
          <div key={c.id} title={`${c.title} · ${STATUS_MAP[c.status].label}`}
               onClick={(e) => { e.stopPropagation(); setDetailId(c.id); }}
               style={{ background: c.channel_color, color: '#fff', borderRadius: 4, padding: '1px 6px',
                        fontSize: 12, marginBottom: 2, overflow: 'hidden', whiteSpace: 'nowrap',
                        textOverflow: 'ellipsis', opacity: c.status === 'published' ? 0.55 : 1 }}>
            {c.title}
          </div>
        ))}
      </div>
    );
  };

  return (
    <Card>
      <Typography.Title level={4} style={{ marginTop: 0 }}>Lịch đăng nội dung</Typography.Title>
      <Typography.Paragraph type="secondary">
        Màu theo kênh: {channels.map((c) => (
          <span key={c.id} style={{ color: c.channel_color || c.color, marginRight: 12, fontWeight: 600 }}>
            ■ {c.name}
          </span>
        ))}
        (bài đã đăng hiện mờ)
      </Typography.Paragraph>
      <Calendar cellRender={cellRender} />
      <ContentDetail contentId={detailId} onClose={() => setDetailId(null)} onChanged={load}
                     onEdit={(c) => { setEditing(c); setDetailId(null); }} />
      <ContentForm open={!!editing} content={editing} channels={channels} users={users}
                   onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
    </Card>
  );
}
