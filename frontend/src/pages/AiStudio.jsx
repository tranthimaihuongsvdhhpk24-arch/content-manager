import { useState } from 'react';
import {
  App, Button, Card, Col, DatePicker, Descriptions, Form, Input, InputNumber, Row, Select, Space,
  Table, Tabs, Tag, Typography,
} from 'antd';
import { CalendarOutlined, RobotOutlined, StarOutlined, VideoCameraOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import api, { errorMessage } from '../api';
import { FORMAT_MAP } from '../constants';
import { ChannelTag, useLookups } from '../components/common';
import CaptionReview from '../components/CaptionReview';

const TONES = ['thân thiện', 'hài hước', 'chuyên nghiệp', 'truyền cảm hứng'].map((v) => ({ value: v, label: v }));
const SourceNote = ({ result }) => result?.source === 'mau' && (
  <Typography.Text type="secondary" style={{ fontSize: 12 }}>(Kết quả mẫu: chưa cấu hình AI_API_KEY)</Typography.Text>
);

// ---------- 1. Kịch bản video ----------
function ScriptTab({ channels }) {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);
  const [input, setInput] = useState(null);

  const run = async (values) => {
    setLoading(true);
    try {
      const { data } = await api.post('/ai/script', values);
      setResult(data);
      setInput(values);
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const asText = (r) => [
    `HOOK: ${r.hook}`, '',
    ...r.scenes.map((s, i) => `Cảnh ${i + 1} (${s.time})\n- Hình ảnh: ${s.visual}\n- Lời thoại: ${s.voiceover}\n- Chữ trên màn hình: ${s.text_on_screen || ''}`),
    '', `CTA: ${r.cta}`, `Nhạc nền: ${r.music}`, `Đạo cụ: ${(r.props || []).join(', ')}`,
  ].join('\n');

  const saveAsContent = async () => {
    const channel = channels.find((c) => c.name === input.channel);
    setSaving(true);
    try {
      await api.post('/contents', {
        title: result.title, body: asText(result), format: 'video', channel_id: channel.id,
        note: 'Kịch bản tạo bằng AI',
      });
      message.success('Đã lưu thành bài mới ở trạng thái "Ý tưởng"');
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Row gutter={24}>
      <Col xs={24} lg={8}>
        <Form layout="vertical" onFinish={run} initialValues={{ duration: 60, tone: 'thân thiện' }}>
          <Form.Item name="topic" label="Chủ đề video" rules={[{ required: true, message: 'Nhập chủ đề' }]}>
            <Input.TextArea rows={2} placeholder="Ví dụ: một ngày làm barista ở quán cà phê nhỏ" />
          </Form.Item>
          <Form.Item name="channel" label="Kênh" rules={[{ required: true, message: 'Chọn kênh' }]}>
            <Select options={channels.map((c) => ({ value: c.name, label: c.name }))} />
          </Form.Item>
          <Form.Item name="duration" label="Thời lượng">
            <Select options={[15, 30, 60, 90, 180].map((s) => ({ value: s, label: s < 60 ? `${s} giây` : `${s / 60} phút` }))} />
          </Form.Item>
          <Form.Item name="tone" label="Giọng văn"><Select options={TONES} /></Form.Item>
          <Button type="primary" htmlType="submit" loading={loading} block icon={<RobotOutlined />}>Viết kịch bản</Button>
        </Form>
      </Col>
      <Col xs={24} lg={16}>
        {result && (
          <Card title={result.title}
                extra={<Space>
                  <Button onClick={() => { navigator.clipboard.writeText(asText(result)); message.success('Đã sao chép'); }}>Sao chép</Button>
                  <Button type="primary" loading={saving} onClick={saveAsContent}>Lưu thành bài</Button>
                </Space>}>
            <SourceNote result={result} />
            <Typography.Paragraph><b>Hook:</b> {result.hook}</Typography.Paragraph>
            <Table size="small" pagination={false} scroll={{ x: 700 }}
                   dataSource={result.scenes.map((s, i) => ({ ...s, key: i }))}
                   columns={[
                     { title: 'Thời gian', dataIndex: 'time', width: 90 },
                     { title: 'Hình ảnh / góc quay', dataIndex: 'visual' },
                     { title: 'Lời thoại', dataIndex: 'voiceover' },
                     { title: 'Chữ trên màn hình', dataIndex: 'text_on_screen', width: 150 },
                   ]} />
            <Descriptions column={1} size="small" style={{ marginTop: 16 }}>
              <Descriptions.Item label="Kêu gọi hành động">{result.cta}</Descriptions.Item>
              <Descriptions.Item label="Nhạc nền">{result.music}</Descriptions.Item>
              <Descriptions.Item label="Đạo cụ">{(result.props || []).map((p) => <Tag key={p}>{p}</Tag>)}</Descriptions.Item>
            </Descriptions>
          </Card>
        )}
      </Col>
    </Row>
  );
}

// ---------- 2. Kế hoạch nội dung theo tháng ----------
function PlanTab({ channels }) {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState([]);

  const colorOf = (name) => channels.find((c) => c.name === name)?.color;

  const run = async (values) => {
    setLoading(true);
    try {
      const { data } = await api.post('/ai/plan', { ...values, month: values.month.format('YYYY-MM') });
      const items = data.items.map((it, i) => ({ ...it, key: i }));
      setResult({ ...data, items });
      setSelected(items.map((it) => it.key));
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const apply = async () => {
    setApplying(true);
    try {
      const items = result.items.filter((it) => selected.includes(it.key));
      const { data } = await api.post('/ai/plan/apply', { items });
      message.success(`Đã thêm ${data.created} bài vào hệ thống (trạng thái "Ý tưởng")`);
      setSelected([]);
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setApplying(false);
    }
  };

  return (
    <Row gutter={24}>
      <Col xs={24} lg={8}>
        <Form layout="vertical" onFinish={run}
              initialValues={{ month: dayjs().add(1, 'month'), count: 12 }}>
          <Form.Item name="month" label="Tháng" rules={[{ required: true }]}>
            <DatePicker picker="month" format="MM/YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="goal" label="Mục tiêu" rules={[{ required: true, message: 'Nhập mục tiêu' }]}>
            <Input.TextArea rows={2} placeholder="Ví dụ: tăng nhận diện thương hiệu dịp Tết" />
          </Form.Item>
          <Form.Item name="industry" label="Khách hàng / lĩnh vực">
            <Input placeholder="Ví dụ: chuỗi trà sữa" />
          </Form.Item>
          <Form.Item name="channels" label="Kênh" rules={[{ required: true, message: 'Chọn kênh' }]}>
            <Select mode="multiple" options={channels.map((c) => ({ value: c.name, label: c.name }))} />
          </Form.Item>
          <Form.Item name="count" label="Số bài trong tháng">
            <InputNumber min={4} max={31} style={{ width: '100%' }} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={loading} block icon={<RobotOutlined />}>Lập kế hoạch</Button>
        </Form>
      </Col>
      <Col xs={24} lg={16}>
        {result && (
          <Card title={<>Chủ đề tháng: {result.theme}</>}
                extra={<Button type="primary" disabled={!selected.length} loading={applying} onClick={apply}>
                  Thêm {selected.length} bài vào hệ thống
                </Button>}>
            <SourceNote result={result} />
            <Table size="small" dataSource={result.items} pagination={false} scroll={{ x: 700 }}
                   rowSelection={{ selectedRowKeys: selected, onChange: setSelected }}
                   columns={[
                     { title: 'Ngày', dataIndex: 'date', width: 100, render: (d) => dayjs(d).format('DD/MM') },
                     { title: 'Kênh', dataIndex: 'channel', width: 100, render: (c) => <ChannelTag name={c} color={colorOf(c)} /> },
                     { title: 'Dạng', dataIndex: 'format', width: 80, render: (f) => FORMAT_MAP[f] || f },
                     { title: 'Tiêu đề', dataIndex: 'title', render: (t, r) => <><b>{t}</b><div style={{ color: '#71717a', fontSize: 12 }}>{r.idea}</div></> },
                   ]} />
          </Card>
        )}
      </Col>
    </Row>
  );
}

// ---------- 3. Chấm điểm caption ----------
function ReviewTab({ channels }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const run = async (values) => {
    setLoading(true);
    try {
      const { data } = await api.post('/ai/review', values);
      setResult(data);
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Row gutter={24}>
      <Col xs={24} lg={10}>
        <Form form={form} layout="vertical" onFinish={run}>
          <Form.Item name="channel" label="Kênh" rules={[{ required: true, message: 'Chọn kênh' }]}>
            <Select options={channels.map((c) => ({ value: c.name, label: c.name }))} />
          </Form.Item>
          <Form.Item name="goal" label="Mục tiêu bài (không bắt buộc)">
            <Input placeholder="Ví dụ: kéo khách đến quán cuối tuần" />
          </Form.Item>
          <Form.Item name="caption" label="Caption" rules={[{ required: true, message: 'Dán caption cần chấm' }]}>
            <Input.TextArea rows={8} showCount maxLength={2000} />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={loading} block icon={<StarOutlined />}>Chấm điểm</Button>
        </Form>
      </Col>
      <Col xs={24} lg={14}>
        <CaptionReview result={result} onUseRewrite={(text) => { form.setFieldValue('caption', text); setResult(null); }} />
      </Col>
    </Row>
  );
}

export default function AiStudio() {
  const { channels } = useLookups();
  return (
    <Card>
      <Typography.Title level={4} style={{ marginTop: 0 }}><RobotOutlined /> Trợ lý AI</Typography.Title>
      <Tabs items={[
        { key: 'script', label: <span><VideoCameraOutlined /> Kịch bản video</span>, children: <ScriptTab channels={channels} /> },
        { key: 'plan', label: <span><CalendarOutlined /> Kế hoạch tháng</span>, children: <PlanTab channels={channels} /> },
        { key: 'review', label: <span><StarOutlined /> Chấm điểm caption</span>, children: <ReviewTab channels={channels} /> },
      ]} />
    </Card>
  );
}
