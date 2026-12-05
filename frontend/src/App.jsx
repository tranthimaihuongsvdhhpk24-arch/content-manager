import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Dropdown, Layout, Menu, Space, Tag, Typography } from 'antd';
import {
  AppstoreOutlined, BarChartOutlined, CalendarOutlined, RobotOutlined, DashboardOutlined, FileTextOutlined,
  IdcardOutlined, LogoutOutlined, TeamOutlined, UserOutlined, WifiOutlined,
} from '@ant-design/icons';
import { useAuth } from './auth';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Contents from './pages/Contents';
import Kanban from './pages/Kanban';
import CalendarPage from './pages/CalendarPage';
import Users from './pages/Users';
import Channels from './pages/Channels';
import AiStudio from './pages/AiStudio';
import Reports from './pages/Reports';
import Register from './pages/Register';
import Profile from './pages/Profile';

const { Sider, Header, Content } = Layout;

function Shell({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const items = [
    { key: '/', icon: <DashboardOutlined />, label: 'Tổng quan' },
    { key: '/contents', icon: <FileTextOutlined />, label: 'Bài nội dung' },
    { key: '/kanban', icon: <AppstoreOutlined />, label: 'Bảng Kanban' },
    { key: '/calendar', icon: <CalendarOutlined />, label: 'Lịch đăng' },
    { key: '/ai', icon: <RobotOutlined />, label: 'Trợ lý AI' },
    { key: '/reports', icon: <BarChartOutlined />, label: 'Báo cáo' },
    ...(user.role === 'admin'
      ? [
          { key: '/users', icon: <TeamOutlined />, label: 'Người dùng' },
          { key: '/channels', icon: <WifiOutlined />, label: 'Kênh' },
        ]
      : []),
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider breakpoint="lg" collapsedWidth={0} theme="light" width={220}
             style={{ borderRight: '1px solid #f0f0f0' }}>
        <div style={{ padding: '20px 24px', fontWeight: 700, fontSize: 20, color: '#6d28d9' }}>
          ContentHub
        </div>
        <Menu mode="inline" selectedKeys={[location.pathname]} items={items}
              onClick={(e) => navigate(e.key)} style={{ borderRight: 0 }} />
      </Sider>
      <Layout>
        <Header style={{ background: '#fff', padding: '0 24px', display: 'flex',
                         justifyContent: 'flex-end', borderBottom: '1px solid #f0f0f0' }}>
          <Dropdown
            menu={{
              items: [
                { key: 'profile', icon: <IdcardOutlined />, label: 'Hồ sơ cá nhân' },
                { type: 'divider' },
                { key: 'logout', icon: <LogoutOutlined />, label: 'Đăng xuất', danger: true },
              ],
              onClick: ({ key }) => {
                if (key === 'profile') return navigate('/profile');
                logout();
                navigate('/login');
              },
            }}
          >
            <Space style={{ cursor: 'pointer' }}>
              <Avatar icon={<UserOutlined />} style={{ background: '#6d28d9' }} />
              <Typography.Text strong>{user.full_name}</Typography.Text>
              <Tag color={user.role === 'admin' ? 'purple' : 'blue'}>
                {user.role === 'admin' ? 'Admin' : 'Editor'}
              </Tag>
            </Space>
          </Dropdown>
        </Header>
        <Content style={{ padding: 24, background: '#f7f7fb' }}>{children}</Content>
      </Layout>
    </Layout>
  );
}

function Protected({ children, adminOnly }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/" replace />;
  return <Shell>{children}</Shell>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/profile" element={<Protected><Profile /></Protected>} />
      <Route path="/" element={<Protected><Dashboard /></Protected>} />
      <Route path="/contents" element={<Protected><Contents /></Protected>} />
      <Route path="/kanban" element={<Protected><Kanban /></Protected>} />
      <Route path="/calendar" element={<Protected><CalendarPage /></Protected>} />
      <Route path="/ai" element={<Protected><AiStudio /></Protected>} />
      <Route path="/reports" element={<Protected><Reports /></Protected>} />
      <Route path="/users" element={<Protected adminOnly><Users /></Protected>} />
      <Route path="/channels" element={<Protected adminOnly><Channels /></Protected>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
