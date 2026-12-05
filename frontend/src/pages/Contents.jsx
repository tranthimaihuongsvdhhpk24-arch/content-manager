import { useCallback, useEffect, useState } from 'react';
import { App, Button, Card, Checkbox, Input, Popconfirm, Select, Space, Table, Tag, Typography } from 'antd';
import { DeleteOutlined, FileExcelOutlined, PaperClipOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import api, { errorMessage } from '../api';
import { useAuth } from '../auth';
import { FORMAT_MAP, STATUSES, STATUS_MAP } from '../constants';
import { exportExcel, fmtDate } from '../exportExcel';
import { ChannelTag, StatusTag, useLookups } from '../components/common';
import ContentForm from '../components/ContentForm';
import ContentDetail from '../components/ContentDetail';

export default function Contents() {
  const { message } = App.useApp();
  const { user } = useAuth();
  const { channels, users } = useLookups();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ status: undefined, channel: undefined, assignee: undefined, q: '', mine: false });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detailId, setDetailId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { ...filters, mine: filters.mine ? 1 : undefined };
      const { data } = await api.get('/contents', { params });
      setRows(data);
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filters, message]);

  useEffect(() => { load(); }, [load]);

  const remove = async (id) => {
    try {
      await api.delete(`/contents/${id}`);
      message.success('Đã xóa bài');
      load();
    } catch (err) {
      message.error(errorMessage(err));
    }
  };

  const setFilter = (key) => (value) => setFilters((f) => ({ ...f, [key]: value }));

  // Xuất đúng danh sách đang hiển thị (đã áp bộ lọc)
  const exportList = () =>
    exportExcel('Danh_sach_bai', [{
      name: 'Bài nội dung',
      widths: [6, 45, 12, 11, 15, 22, 12, 12, 9, 30],
      rows: rows.map((r) => ({
        'Mã': r.id,
        'Tiêu đề': r.title,
        'Kênh': r.channel_name,
        'Định dạng': FORMAT_MAP[r.format],
        'Trạng thái': STATUS_MAP[r.status].label,
        'Người phụ trách': r.assignee_name || '',
        'Deadline': fmtDate(r.deadline),
        'Ngày đăng': fmtDate(r.publish_date),
        'Quá hạn': r.is_overdue ? 'Có' : '',
        'Hashtag': r.hashtags || '',
      })),
    }]);

  const columns = [
    {
      title: 'Tiêu đề', dataIndex: 'title',
      render: (t, r) => (
        <Space size={6}>
          <a onClick={() => setDetailId(r.id)}>{t}</a>
          {r.attachment_count > 0 && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              <PaperClipOutlined /> {r.attachment_count}
            </Typography.Text>
          )}
        </Space>
      ),
    },
    {
      title: 'Kênh', dataIndex: 'channel_name', width: 110,
      render: (_, r) => <ChannelTag name={r.channel_name} color={r.channel_color} />,
    },
    { title: 'Định dạng', dataIndex: 'format', width: 100, render: (f) => FORMAT_MAP[f] },
    { title: 'Trạng thái', dataIndex: 'status', width: 130, render: (s) => <StatusTag status={s} /> },
    { title: 'Phụ trách', dataIndex: 'assignee_name', width: 150, render: (n) => n || '—' },
    {
      title: 'Deadline', dataIndex: 'deadline', width: 130,
      sorter: (a, b) => (a.deadline || '').localeCompare(b.deadline || ''),
      render: (d, r) => (
        <Space size={4}>
          {d ? dayjs(d).format('DD/MM/YYYY') : '—'}
          {!!r.is_overdue && <Tag color="red">Quá hạn</Tag>}
        </Space>
      ),
    },
    {
      title: 'Ngày đăng', dataIndex: 'publish_date', width: 110,
      sorter: (a, b) => (a.publish_date || '').localeCompare(b.publish_date || ''),
      render: (d) => (d ? dayjs(d).format('DD/MM/YYYY') : '—'),
    },
    {
      title: '', width: 50,
      render: (_, r) => (user.role === 'admin' || r.created_by === user.id) && (
        <Popconfirm title="Xóa bài này?" okText="Xóa" cancelText="Hủy" onConfirm={() => remove(r.id)}>
          <Button type="text" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      ),
    },
  ];

  return (
    <Card>
      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 16 }} wrap>
        <Typography.Title level={4} style={{ margin: 0 }}>Bài nội dung</Typography.Title>
        <Space>
          <Button icon={<FileExcelOutlined />} onClick={exportList} disabled={!rows.length}>
            Xuất Excel
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); setFormOpen(true); }}>
            Thêm bài
          </Button>
        </Space>
      </Space>

      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search placeholder="Tìm theo tiêu đề" allowClear style={{ width: 240 }}
                      onSearch={setFilter('q')} />
        <Select placeholder="Trạng thái" allowClear style={{ width: 150 }} options={STATUSES}
                value={filters.status} onChange={setFilter('status')} />
        <Select placeholder="Kênh" allowClear style={{ width: 140 }} value={filters.channel}
                options={channels.map((c) => ({ value: c.id, label: c.name }))}
                onChange={setFilter('channel')} />
        <Select placeholder="Người phụ trách" allowClear style={{ width: 180 }} value={filters.assignee}
                options={users.map((u) => ({ value: u.id, label: u.full_name }))}
                onChange={setFilter('assignee')} />
        <Checkbox checked={filters.mine} onChange={(e) => setFilter('mine')(e.target.checked)}>
          Chỉ bài của tôi
        </Checkbox>
      </Space>

      <Table rowKey="id" columns={columns} dataSource={rows} loading={loading}
             pagination={{ pageSize: 10 }} scroll={{ x: 900 }} />

      <ContentForm open={formOpen} content={editing} channels={channels} users={users}
                   onClose={() => setFormOpen(false)}
                   onSaved={() => { setFormOpen(false); load(); }} />

      <ContentDetail contentId={detailId} onClose={() => setDetailId(null)}
                     onEdit={(c) => { setEditing(c); setFormOpen(true); setDetailId(null); }}
                     onChanged={load} />
    </Card>
  );
}
