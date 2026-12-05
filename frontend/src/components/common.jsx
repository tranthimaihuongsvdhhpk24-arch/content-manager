import { useEffect, useState } from 'react';
import { Tag } from 'antd';
import api from '../api';
import { STATUS_MAP } from '../constants';

export function StatusTag({ status }) {
  const s = STATUS_MAP[status];
  return <Tag color={s?.color}>{s?.label || status}</Tag>;
}

export function ChannelTag({ name, color }) {
  return <Tag color={color} style={{ color: '#fff' }}>{name}</Tag>;
}

// Danh sách kênh và người dùng để đổ vào ô chọn
export function useLookups() {
  const [channels, setChannels] = useState([]);
  const [users, setUsers] = useState([]);
  useEffect(() => {
    api.get('/channels').then((r) => setChannels(r.data)).catch(() => {});
    api.get('/users/options').then((r) => setUsers(r.data)).catch(() => {});
  }, []);
  return { channels, users };
}
