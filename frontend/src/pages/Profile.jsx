import { useState } from 'react';
import { App, Button, Card, Col, Form, Input, Row, Tag, Typography } from 'antd';
import api, { errorMessage } from '../api';
import { useAuth } from '../auth';

// Hồ sơ cá nhân: sửa họ tên, email và đổi mật khẩu
export default function Profile() {
  const { message } = App.useApp();
  const { user, updateUser } = useAuth();
  const [savingInfo, setSavingInfo] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [pwForm] = Form.useForm();

  const saveInfo = async (values) => {
    setSavingInfo(true);
    try {
      const { data } = await api.put('/auth/profile', values);
      updateUser(data);
      message.success('Đã cập nhật hồ sơ');
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setSavingInfo(false);
    }
  };

  const changePassword = async ({ current_password, new_password }) => {
    setSavingPw(true);
    try {
      await api.put('/auth/password', { current_password, new_password });
      message.success('Đã đổi mật khẩu');
      pwForm.resetFields();
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <>
      <Typography.Title level={4} style={{ marginTop: 0 }}>Hồ sơ cá nhân</Typography.Title>
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="Thông tin" extra={<Tag color={user.role === 'admin' ? 'purple' : 'blue'}>
            {user.role === 'admin' ? 'Admin' : 'Editor'}</Tag>}>
            <Form layout="vertical" onFinish={saveInfo}
                  initialValues={{ full_name: user.full_name, email: user.email }}>
              <Form.Item name="full_name" label="Họ tên" rules={[{ required: true, whitespace: true, message: 'Nhập họ tên' }]}>
                <Input />
              </Form.Item>
              <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email', message: 'Email không hợp lệ' }]}>
                <Input />
              </Form.Item>
              <Button type="primary" htmlType="submit" loading={savingInfo}>Lưu thông tin</Button>
            </Form>
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Đổi mật khẩu">
            <Form form={pwForm} layout="vertical" onFinish={changePassword}>
              <Form.Item name="current_password" label="Mật khẩu hiện tại" rules={[{ required: true, message: 'Nhập mật khẩu hiện tại' }]}>
                <Input.Password />
              </Form.Item>
              <Form.Item name="new_password" label="Mật khẩu mới" rules={[{ required: true, min: 6, message: 'Ít nhất 6 ký tự' }]}>
                <Input.Password />
              </Form.Item>
              <Form.Item name="confirm" label="Nhập lại mật khẩu mới" dependencies={['new_password']}
                         rules={[{ required: true, message: 'Nhập lại mật khẩu mới' },
                                 ({ getFieldValue }) => ({
                                   validator: (_, v) => (!v || v === getFieldValue('new_password')
                                     ? Promise.resolve() : Promise.reject(new Error('Mật khẩu nhập lại không khớp'))),
                                 })]}>
                <Input.Password />
              </Form.Item>
              <Button type="primary" htmlType="submit" loading={savingPw}>Đổi mật khẩu</Button>
            </Form>
          </Card>
        </Col>
      </Row>
    </>
  );
}
