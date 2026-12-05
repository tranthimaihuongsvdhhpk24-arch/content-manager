import { useEffect, useState } from 'react';
import { App, Button, Card, ColorPicker, Form, Input, Modal, Popconfirm, Space, Table, Typography } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import api, { errorMessage } from '../api';

export default function Channels() {
  const { message } = App.useApp();
  const [rows, setRows] = useState([]);
  const [editing, setEditing] = useState(null);
  const [form] = Form.useForm();

  const load = () => api.get('/channels').then((r) => setRows(r.data)).catch((err) => message.error(errorMessage(err)));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const open = (c) => {
    setEditing(c);
    form.resetFields();
    form.setFieldsValue(c.id ? c : { color: '#1677ff' });
  };

  const save = async () => {
    const values = await form.validateFields();
    const color = typeof values.color === 'string' ? values.color : values.color.toHexString();
    try {
      if (editing.id) await api.put(`/channels/${editing.id}`, { ...values, color });
      else await api.post('/channels', { ...values, color });
      message.success('Đã lưu');
      setEditing(null);
      load();
    } catch (err) {
      message.error(errorMessage(err));
    }
  };

  const remove = async (id) => {
    try {
      await api.delete(`/channels/${id}`);
      message.success('Đã xóa kênh');
      load();
    } catch (err) {
      message.error(errorMessage(err));
    }
  };

  const columns = [
    {
      title: 'Kênh', dataIndex: 'name',
      render: (n, c) => (
        <Space>
          <span style={{ display: 'inline-block', width: 14, height: 14, borderRadius: 3, background: c.color }} />
          {n}
        </Space>
      ),
    },
    { title: 'Mã màu', dataIndex: 'color', width: 120 },
    {
      title: '', width: 100,
      render: (_, c) => (
        <Space>
          <Button type="text" icon={<EditOutlined />} onClick={() => open(c)} />
          <Popconfirm title="Xóa kênh này?" okText="Xóa" cancelText="Hủy" onConfirm={() => remove(c.id)}>
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Card>
      <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 16 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>Kênh đăng</Typography.Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => open({})}>Thêm kênh</Button>
      </Space>
      <Table rowKey="id" columns={columns} dataSource={rows} pagination={false} />

      <Modal open={!!editing} title={editing?.id ? 'Sửa kênh' : 'Thêm kênh'}
             onCancel={() => setEditing(null)} onOk={save} okText="Lưu" cancelText="Hủy">
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="Tên kênh" rules={[{ required: true, message: 'Nhập tên kênh' }]}>
            <Input placeholder="Ví dụ: Instagram" />
          </Form.Item>
          <Form.Item name="color" label="Màu hiển thị">
            <ColorPicker showText />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
