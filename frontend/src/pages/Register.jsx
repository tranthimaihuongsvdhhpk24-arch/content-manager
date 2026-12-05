import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Alert, Button, Card, Form, Input, Result, Typography } from 'antd';
import { LockOutlined, MailOutlined, UserOutlined } from '@ant-design/icons';
import api, { errorMessage } from '../api';
import { useAuth } from '../auth';

// Nhân viên tự đăng ký. Tài khoản ở trạng thái chờ duyệt cho tới khi Admin kích hoạt.
export default function Register() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const onFinish = async ({ full_name, email, password }) => {
    setLoading(true);
    setError('');
    try {
      await api.post('/auth/register', { full_name, email, password });
      setDone(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center',
                  background: 'linear-gradient(135deg, #ede9fe 0%, #f5f3ff 100%)' }}>
      <Card style={{ width: 400 }}>
        {done ? (
          <Result status="success" title="Đăng ký thành công"
                  subTitle="Tài khoản của bạn đang chờ Admin duyệt. Bạn sẽ đăng nhập được sau khi được duyệt."
                  extra={<Link to="/login"><Button type="primary">Về trang đăng nhập</Button></Link>} />
        ) : (
          <>
            <Typography.Title level={3} style={{ marginBottom: 4, color: '#6d28d9' }}>Đăng ký</Typography.Title>
            <Typography.Paragraph type="secondary">Tạo tài khoản nhân viên nội dung</Typography.Paragraph>
            {error && <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />}
            <Form layout="vertical" onFinish={onFinish}>
              <Form.Item name="full_name" label="Họ tên" rules={[{ required: true, whitespace: true, message: 'Nhập họ tên' }]}>
                <Input prefix={<UserOutlined />} />
              </Form.Item>
              <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email', message: 'Email không hợp lệ' }]}>
                <Input prefix={<MailOutlined />} placeholder="email@congty.com" />
              </Form.Item>
              <Form.Item name="password" label="Mật khẩu" rules={[{ required: true, min: 6, message: 'Ít nhất 6 ký tự' }]}>
                <Input.Password prefix={<LockOutlined />} />
              </Form.Item>
              <Form.Item name="confirm" label="Nhập lại mật khẩu" dependencies={['password']}
                         rules={[{ required: true, message: 'Nhập lại mật khẩu' },
                                 ({ getFieldValue }) => ({
                                   validator: (_, v) => (!v || v === getFieldValue('password')
                                     ? Promise.resolve() : Promise.reject(new Error('Mật khẩu nhập lại không khớp'))),
                                 })]}>
                <Input.Password prefix={<LockOutlined />} />
              </Form.Item>
              <Button type="primary" htmlType="submit" block loading={loading}>Đăng ký</Button>
            </Form>
            <div style={{ textAlign: 'center', marginTop: 16 }}>
              Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
