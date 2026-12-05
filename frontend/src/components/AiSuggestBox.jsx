import { useState } from 'react';
import { App, Button, Card, Input, List, Select, Space, Tag, Typography } from 'antd';
import { RobotOutlined } from '@ant-design/icons';
import api, { errorMessage } from '../api';

// Hộp AI gợi ý: nhập chủ đề → nhận 3 tiêu đề, caption, hashtag → bấm "Dùng" để điền vào form
export default function AiSuggestBox({ channelName, contentId, onUse }) {
  const { message } = App.useApp();
  const [topic, setTopic] = useState('');
  const [tone, setTone] = useState('thân thiện');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  const run = async () => {
    if (!topic.trim()) return message.warning('Nhập chủ đề trước');
    if (!channelName) return message.warning('Chọn kênh trước để AI viết đúng phong cách');
    setLoading(true);
    try {
      const { data } = await api.post('/ai/suggest', {
        topic, channel: channelName, tone, content_id: contentId,
      });
      setResult(data);
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card size="small" style={{ background: '#faf5ff', borderColor: '#ddd6fe', marginBottom: 16 }}
          title={<Space><RobotOutlined style={{ color: '#6d28d9' }} />AI gợi ý nội dung</Space>}>
      <Space.Compact style={{ width: '100%' }}>
        <Input placeholder="Chủ đề, ví dụ: cà phê muối Huế" value={topic}
               onChange={(e) => setTopic(e.target.value)} onPressEnter={run} />
        <Select value={tone} onChange={setTone} style={{ width: 150 }}
                options={['thân thiện', 'hài hước', 'chuyên nghiệp', 'truyền cảm hứng']
                  .map((v) => ({ value: v, label: v }))} />
        <Button type="primary" loading={loading} onClick={run}>Gợi ý</Button>
      </Space.Compact>

      {result && (
        <div style={{ marginTop: 12 }}>
          {result.source === 'mau' && (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              (Gợi ý mẫu: chưa cấu hình AI_API_KEY)
            </Typography.Text>
          )}
          <List size="small" header={<b>Tiêu đề</b>} dataSource={result.titles}
                renderItem={(t) => (
                  <List.Item actions={[<a key="use" onClick={() => onUse({ title: t })}>Dùng</a>]}>{t}</List.Item>
                )} />
          <Typography.Paragraph style={{ marginTop: 8 }}>
            <b>Caption:</b> {result.caption}{' '}
            <a onClick={() => onUse({ body: result.caption })}>Dùng</a>
          </Typography.Paragraph>
          <div>
            {result.hashtags?.map((h) => <Tag key={h}>{h}</Tag>)}
            <a onClick={() => onUse({ hashtags: result.hashtags.join(' ') })}>Dùng</a>
          </div>
          <Button size="small" style={{ marginTop: 8 }}
                  onClick={() => onUse({
                    title: result.titles[0], body: result.caption, hashtags: result.hashtags.join(' '),
                  })}>
            Dùng tất cả
          </Button>
        </div>
      )}
    </Card>
  );
}
