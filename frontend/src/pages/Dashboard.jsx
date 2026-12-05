import { useEffect, useState } from 'react';
import { Alert, App, Button, Card, Col, List, Row, Spin, Statistic, Tag, Typography } from 'antd';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import dayjs from 'dayjs';
import api, { errorMessage } from '../api';
import { useAuth } from '../auth';
import { STATUSES } from '../constants';
import { StatusTag } from '../components/common';

const STATUS_COLORS = { idea: '#a1a1aa', in_progress: '#3b82f6', review: '#f59e0b', approved: '#06b6d4', published: '#22c55e' };

export default function Dashboard() {
  const { message } = App.useApp();
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/stats').then((r) => setStats(r.data)).catch((err) => message.error(errorMessage(err)));
  }, [message]);

  if (!stats) return <Spin />;

  const byStatus = STATUSES.map((s) => ({
    key: s.value,
    name: s.label,
    count: Number(stats.byStatus.find((x) => x.status === s.value)?.count || 0),
  }));
  const byChannel = stats.byChannel.map((c) => ({ ...c, count: Number(c.count) }));

  return (
    <>
      <Typography.Title level={4} style={{ marginTop: 0 }}>
        Xin chào, {user.full_name}
      </Typography.Title>
      <Typography.Paragraph type="secondary">
        {user.role === 'admin' ? 'Số liệu toàn hệ thống' : 'Số liệu các bài bạn phụ trách'}
      </Typography.Paragraph>

      {stats.pending_users > 0 && (
        <Alert type="warning" showIcon style={{ marginBottom: 16 }}
               message={`Có ${stats.pending_users} tài khoản mới đăng ký đang chờ duyệt`}
               action={<Button size="small" onClick={() => navigate('/users')}>Xem ngay</Button>} />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={12} md={6}><Card><Statistic title="Tổng số bài" value={stats.total} /></Card></Col>
        <Col xs={12} md={6}><Card><Statistic title="Đã đăng" value={stats.published} valueStyle={{ color: '#16a34a' }} /></Card></Col>
        <Col xs={12} md={6}><Card><Statistic title="Chờ duyệt" value={stats.waiting_review} valueStyle={{ color: '#d97706' }} /></Card></Col>
        <Col xs={12} md={6}><Card><Statistic title="Quá hạn" value={stats.overdue} valueStyle={{ color: '#dc2626' }} /></Card></Col>

        <Col xs={24} lg={12}>
          <Card title="Số bài theo trạng thái">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={byStatus}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip formatter={(v) => [v, 'Số bài']} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {byStatus.map((s) => <Cell key={s.key} fill={STATUS_COLORS[s.key]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Số bài theo kênh">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={byChannel} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" allowDecimals={false} />
                <YAxis type="category" dataKey="channel" />
                <Tooltip formatter={(v) => [v, 'Số bài']} />
                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                  {byChannel.map((c) => <Cell key={c.channel} fill={c.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </Col>

        <Col span={24}>
          <Card title="Deadline sắp tới">
            <List dataSource={stats.upcoming} locale={{ emptyText: 'Không có bài nào đang chờ' }}
                  renderItem={(c) => {
                    const late = dayjs(c.deadline).isBefore(dayjs(), 'day');
                    return (
                      <List.Item>
                        <List.Item.Meta title={c.title} description={c.channel_name} />
                        <StatusTag status={c.status} />
                        <Tag color={late ? 'red' : 'default'}>
                          {late ? 'Quá hạn ' : 'Hạn '}{dayjs(c.deadline).format('DD/MM/YYYY')}
                        </Tag>
                      </List.Item>
                    );
                  }} />
          </Card>
        </Col>
      </Row>
    </>
  );
}
