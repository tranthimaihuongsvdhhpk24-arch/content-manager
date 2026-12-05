import { useCallback, useEffect, useState } from 'react';
import { App, Button, Card, Col, DatePicker, Progress, Row, Space, Statistic, Table, Typography } from 'antd';
import { FileExcelOutlined } from '@ant-design/icons';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import dayjs from 'dayjs';
import api, { errorMessage } from '../api';
import { useAuth } from '../auth';
import { exportExcel, fmtDate } from '../exportExcel';
import { STATUS_MAP } from '../constants';

const PRESETS = [
  { label: '30 ngày qua', value: [dayjs().subtract(30, 'day'), dayjs()] },
  { label: 'Tháng này', value: [dayjs().startOf('month'), dayjs().endOf('month')] },
  { label: 'Tháng trước', value: [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')] },
  { label: 'Năm nay', value: [dayjs().startOf('year'), dayjs().endOf('year')] },
];

const rateColor = (r) => (r >= 80 ? '#16a34a' : r >= 50 ? '#d97706' : '#dc2626');

// Báo cáo hiệu suất theo người phụ trách: đúng hạn / trễ hạn / quá hạn / bị trả bài
export default function Reports() {
  const { message } = App.useApp();
  const { user } = useAuth();
  const [range, setRange] = useState(PRESETS[0].value);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: d } = await api.get('/reports/performance', {
        params: { from: range[0].format('YYYY-MM-DD'), to: range[1].format('YYYY-MM-DD') },
      });
      setData(d);
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [range, message]);

  useEffect(() => { load(); }, [load]);

  const exportReport = async () => {
    // Thêm sheet chi tiết các bài trong khoảng thời gian
    const { data: list } = await api.get('/contents', { params: user.role === 'admin' ? {} : { mine: 1 } });
    const from = range[0].format('YYYY-MM-DD');
    const to = range[1].format('YYYY-MM-DD');
    const inRange = list.filter((c) => c.deadline && c.deadline >= from && c.deadline <= to);
    const s = data.summary;

    exportExcel('Bao_cao_hieu_suat', [
      {
        name: 'Hiệu suất',
        widths: [24, 10, 10, 12, 10, 10, 12, 14, 14],
        rows: [
          ...data.people.map((p) => ({
            'Nhân viên': p.full_name,
            'Tổng bài': p.total,
            'Đã đăng': p.published,
            'Đúng hạn': p.on_time,
            'Trễ hạn': p.late,
            'Quá hạn': p.overdue,
            'Chưa tới hạn': p.pending,
            'Lần bị trả bài': p.rejections,
            'Tỷ lệ đúng hạn': p.on_time_rate === null ? '' : `${p.on_time_rate}%`,
          })),
          {
            'Nhân viên': 'TỔNG',
            'Tổng bài': s.total,
            'Đã đăng': s.published,
            'Đúng hạn': s.on_time,
            'Trễ hạn': s.late,
            'Quá hạn': s.overdue,
            'Chưa tới hạn': '',
            'Lần bị trả bài': s.rejections,
            'Tỷ lệ đúng hạn': s.on_time_rate === null ? '' : `${s.on_time_rate}%`,
          },
        ],
      },
      {
        name: 'Chi tiết bài',
        widths: [45, 12, 22, 14, 12, 12],
        rows: inRange.map((c) => ({
          'Tiêu đề': c.title,
          'Kênh': c.channel_name,
          'Người phụ trách': c.assignee_name || '',
          'Trạng thái': STATUS_MAP[c.status]?.label || c.status,
          'Deadline': fmtDate(c.deadline),
          'Ngày đăng': fmtDate(c.publish_date),
        })),
      },
      {
        name: 'Thông tin',
        widths: [20, 40],
        rows: [
          { 'Mục': 'Khoảng thời gian', 'Giá trị': `${fmtDate(from)} - ${fmtDate(to)}` },
          { 'Mục': 'Người xuất', 'Giá trị': user.full_name },
          { 'Mục': 'Thời điểm xuất', 'Giá trị': dayjs().format('HH:mm DD/MM/YYYY') },
          { 'Mục': 'Cách tính', 'Giá trị': 'Đúng hạn = lần gửi duyệt đầu tiên không muộn hơn deadline' },
        ],
      },
    ]);
  };

  const columns = [
    { title: 'Nhân viên', dataIndex: 'full_name', fixed: 'left' },
    { title: 'Tổng bài', dataIndex: 'total', width: 90, sorter: (a, b) => a.total - b.total },
    { title: 'Đã đăng', dataIndex: 'published', width: 90 },
    { title: 'Đúng hạn', dataIndex: 'on_time', width: 90 },
    { title: 'Trễ hạn', dataIndex: 'late', width: 90 },
    { title: 'Quá hạn', dataIndex: 'overdue', width: 90, render: (v) => <span style={{ color: v ? '#dc2626' : undefined }}>{v}</span> },
    { title: 'Bị trả bài', dataIndex: 'rejections', width: 100 },
    {
      title: 'Tỷ lệ đúng hạn', dataIndex: 'on_time_rate', width: 180,
      sorter: (a, b) => (a.on_time_rate ?? -1) - (b.on_time_rate ?? -1),
      render: (r) => (r === null ? '—' : <Progress percent={r} size="small" strokeColor={rateColor(r)} />),
    },
  ];

  const s = data?.summary;

  return (
    <>
      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 16 }} wrap>
        <Typography.Title level={4} style={{ margin: 0 }}>Báo cáo hiệu suất</Typography.Title>
        <Space wrap>
          <DatePicker.RangePicker value={range} format="DD/MM/YYYY" presets={PRESETS} allowClear={false}
                                  onChange={(v) => v && setRange(v)} />
          <Button icon={<FileExcelOutlined />} onClick={exportReport} disabled={!data}>Xuất Excel</Button>
        </Space>
      </Space>
      <Typography.Paragraph type="secondary">
        Tính trên các bài có deadline trong khoảng đã chọn. Đúng hạn = gửi duyệt lần đầu không muộn hơn deadline.
      </Typography.Paragraph>

      {s && (
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          <Col xs={12} md={6}><Card><Statistic title="Số bài trong kỳ" value={s.total} /></Card></Col>
          <Col xs={12} md={6}>
            <Card><Statistic title="Tỷ lệ đúng hạn" value={s.on_time_rate ?? '—'} suffix={s.on_time_rate === null ? '' : '%'}
                             valueStyle={{ color: s.on_time_rate === null ? undefined : rateColor(s.on_time_rate) }} /></Card>
          </Col>
          <Col xs={12} md={6}><Card><Statistic title="Trễ + quá hạn" value={s.late + s.overdue} valueStyle={{ color: '#dc2626' }} /></Card></Col>
          <Col xs={12} md={6}><Card><Statistic title="Lần bị trả bài" value={s.rejections} /></Card></Col>
        </Row>
      )}

      <Card title="Theo nhân viên" style={{ marginBottom: 16 }}>
        <Table rowKey="id" columns={columns} dataSource={data?.people || []} loading={loading}
               pagination={false} scroll={{ x: 900 }} />
      </Card>

      {data?.people.length > 0 && (
        <Card title="Đúng hạn và trễ hạn theo nhân viên">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.people}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="full_name" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="on_time" name="Đúng hạn" stackId="a" fill="#22c55e" />
              <Bar dataKey="late" name="Trễ hạn" stackId="a" fill="#f59e0b" />
              <Bar dataKey="overdue" name="Quá hạn" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      )}
    </>
  );
}
