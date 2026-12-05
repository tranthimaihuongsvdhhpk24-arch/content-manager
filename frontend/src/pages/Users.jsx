import { useEffect, useState } from 'react';
import {
  App, Badge, Button, Card, Form, Input, Modal, Popconfirm, Segmented, Select, Space, Switch, Table, Tag, Typography,
} from 'antd';
import { CheckOutlined, CloseOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import api, { errorMessage } from '../api';
import { useAuth } from '../auth';

const ROLES = [{ value: 'admin', label: 'Admin' }, { value: 'editor', label: 'Editor' }];

export default function Users() {
  const { message } = App.useApp();
  const { user: me } = useAuth();
  const [rows, setRows] = useState([]);
  const [editing, setEditing] = useState(null); // null = đóng, {} = thêm mới, object = sửa
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState('all');
  const [form] = Form.useForm();

  const load = () => api.get('/users').then((r) => setRows(r.data)).catch((err) => message.error(errorMessage(err)));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const open = (u) => {
    setEditing(u);
    form.resetFields();
    form.setFieldsValue(u.id ? { full_name: u.full_name, email: u.email, role: u.role } : { role: 'editor' });
  };

  const save = async () => {
    const values = await form.validateFields();
    if (!values.password) delete values.password;
    setSaving(true);
    try {
      if (editing.id) await api.put(`/users/${editing.id}`, values);
      else await api.post('/users', values);
      message.success('Đã lưu');
      setEditing(null);
      load();
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const approve = async (u) => {
    try {
      await api.post(`/users/${u.id}/approve`);
      message.success(`Đã duyệt tài khoản ${u.full_name}`);
      load();
    } catch (err) {
      message.error(errorMessage(err));
    }
  };

  const reject = async (u) => {
    try {
      await api.delete(`/users/${u.id}/reject`);
      message.success('Đã từ chối đăng ký');
      load();
    } catch (err) {
      message.error(errorMessage(err));
    }
  };

  const toggleActive = async (u, is_active) => {
    try {
      await api.put(`/users/${u.id}`, { is_active });
      message.success(is_active ? 'Đã mở khóa' : 'Đã khóa tài khoản');
      load();
    } catch (err) {
      message.error(errorMessage(err));
    }
  };

  const columns = [
    { title: 'Họ tên', dataIndex: 'full_name' },
    { title: 'Email', dataIndex: 'email' },
    {
      title: 'Vai trò', dataIndex: 'role', width: 100,
      render: (r) => <Tag color={r === 'admin' ? 'purple' : 'blue'}>{r === 'admin' ? 'Admin' : 'Editor'}</Tag>,
    },
    {
      title: 'Trạng thái', dataIndex: 'is_active', width: 230,
      render: (v, u) => (!u.is_approved ? (
        <Space>
          <Tag color="orange">Chờ duyệt</Tag>
          <Button size="small" type="primary" icon={<CheckOutlined />} onClick={() => approve(u)}>Duyệt</Button>
          <Popconfirm title="Từ chối và xóa đăng ký này?" okText="Từ chối" cancelText="Hủy"
                      onConfirm={() => reject(u)}>
            <Button size="small" danger icon={<CloseOutlined />}>Từ chối</Button>
          </Popconfirm>
        </Space>
      ) : (
        <Space>
          <Switch checked={!!v} disabled={u.id === me.id} onChange={(c) => toggleActive(u, c)} />
          {v ? 'Hoạt động' : <Typography.Text type="danger">Đã khóa</Typography.Text>}
        </Space>
      )),
    },
    { title: 'Ngày tạo', dataIndex: 'created_at', width: 120, render: (d) => dayjs(d).format('DD/MM/YYYY') },
    { title: '', width: 60, render: (_, u) => u.is_approved && <Button type="text" icon={<EditOutlined />} onClick={() => open(u)} /> },
  ];

  const pending = rows.filter((u) => !u.is_approved);
  const shown = view === 'pending' ? pending : rows;

  return (
    <Card>
      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 16 }} wrap>
        <Typography.Title level={4} style={{ margin: 0 }}>Người dùng</Typography.Title>
        <Space wrap>
          <Segmented value={view} onChange={setView}
                     options={[
                       { value: 'all', label: `Tất cả (${rows.length})` },
                       { value: 'pending', label: <Badge count={pending.length} size="small" offset={[10, 0]}>Chờ duyệt</Badge> },
                     ]} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => open({})}>Thêm người dùng</Button>
        </Space>
      </Space>
      <Table rowKey="id" columns={columns} dataSource={shown} pagination={false}
             locale={{ emptyText: view === 'pending' ? 'Không có tài khoản nào chờ duyệt' : undefined }} />

      <Modal open={!!editing} title={editing?.id ? 'Sửa người dùng' : 'Thêm người dùng'}
             onCancel={() => setEditing(null)} onOk={save} okText="Lưu" cancelText="Hủy" confirmLoading={saving}>
        <Form form={form} layout="vertical">
          <Form.Item name="full_name" label="Họ tên" rules={[{ required: true, message: 'Nhập họ tên' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email', message: 'Email không hợp lệ' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="role" label="Vai trò">
            <Select options={ROLES} disabled={editing?.id === me.id} />
          </Form.Item>
          <Form.Item name="password" label={editing?.id ? 'Mật khẩu mới (để trống nếu không đổi)' : 'Mật khẩu'}
                     rules={[{ required: !editing?.id, message: 'Nhập mật khẩu' },
                             { min: 6, message: 'Ít nhất 6 ký tự' }]}>
            <Input.Password />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
