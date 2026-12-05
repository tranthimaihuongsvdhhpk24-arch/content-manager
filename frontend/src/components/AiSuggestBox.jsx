import { useState } from 'react';
import {
  App, Button, Card, Col, Collapse, Input, List, Row, Select, Space, Tabs, Tag, Typography,
} from 'antd';
import { CheckOutlined, RobotOutlined } from '@ant-design/icons';
import api, { errorMessage } from '../api';

const TONES = ['thân thiện', 'hài hước', 'chuyên nghiệp', 'truyền cảm hứng', 'sang trọng', 'gần gũi đời thường'];
const GOALS = ['tăng tương tác', 'bán hàng / chuyển đổi', 'nhận diện thương hiệu', 'chia sẻ kiến thức', 'giới thiệu sự kiện', 'tuyển dụng'];
const LENGTHS = [{ value: 'short', label: 'Ngắn' }, { value: 'medium', label: 'Vừa' }, { value: 'long', label: 'Dài' }];
const HASHTAG_GROUPS = [
  { key: 'popular', label: 'Phổ biến', color: 'blue' },
  { key: 'niche', label: 'Ngách', color: 'purple' },
  { key: 'brand', label: 'Thương hiệu', color: 'gold' },
];

const toOptions = (arr) => arr.map((v) => ({ value: v, label: v }));
// Kết quả cũ (titles là chuỗi) vẫn hiển thị được
const titleText = (t) => (typeof t === 'string' ? t : t.text);

// Hộp AI gợi ý: nhập chủ đề (+ tùy chọn) → nhận nhiều phương án → bấm "Dùng" để điền vào form
export default function AiSuggestBox({ channelName, format, contentId, onUse }) {
  const { message } = App.useApp();
  const [topic, setTopic] = useState('');
  const [opts, setOpts] = useState({ tone: 'thân thiện', goal: 'tăng tương tác', length: 'medium', audience: '', brand: '', key_points: '' });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [pickedTags, setPickedTags] = useState([]);

  const setOpt = (k) => (v) => setOpts((o) => ({ ...o, [k]: v?.target ? v.target.value : v }));

  const run = async () => {
    if (!topic.trim()) return message.warning('Nhập chủ đề trước');
    if (!channelName) return message.warning('Chọn kênh trước để AI viết đúng phong cách');
    setLoading(true);
    try {
      const { data } = await api.post('/ai/suggest', {
        topic, channel: channelName, format, content_id: contentId, ...opts,
      });
      setResult(data);
      const all = HASHTAG_GROUPS.flatMap((g) => data.hashtags?.[g.key] || []);
      setPickedTags(all);
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const use = (values, label) => {
    onUse(values);
    message.success(`Đã điền ${label} vào form`);
  };

  const toggleTag = (tag) =>
    setPickedTags((p) => (p.includes(tag) ? p.filter((t) => t !== tag) : [...p, tag]));

  const useLink = (values, label) => <a key="use" onClick={() => use(values, label)}>Dùng</a>;

  const tabs = result && [
    {
      key: 'titles',
      label: `Tiêu đề (${result.titles.length})`,
      children: (
        <List size="small" dataSource={result.titles}
              renderItem={(t) => (
                <List.Item actions={[useLink({ title: titleText(t) }, 'tiêu đề')]}>
                  <Space align="start">
                    {t.style && <Tag color="purple">{t.style}</Tag>}
                    <span>{titleText(t)}</span>
                  </Space>
                </List.Item>
              )} />
      ),
    },
    {
      key: 'captions',
      label: `Caption (${result.captions?.length || 1})`,
      children: (
        <Space direction="vertical" style={{ width: '100%' }}>
          {(result.captions || [{ style: 'Caption', text: result.caption }]).map((c) => (
            <Card key={c.style} size="small" title={<Tag color="geekblue">{c.style}</Tag>}
                  extra={<Button size="small" type="primary" onClick={() => use({ body: c.text }, 'caption')}>Dùng bản này</Button>}>
              <Typography.Paragraph copyable={{ text: c.text }} style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
                {c.text}
              </Typography.Paragraph>
            </Card>
          ))}
        </Space>
      ),
    },
    {
      key: 'hooks',
      label: 'Mở đầu & CTA',
      children: (
        <Row gutter={16}>
          <Col xs={24} md={12}>
            <Typography.Text strong>Câu mở đầu (hook)</Typography.Text>
            <List size="small" dataSource={result.hooks || []}
                  renderItem={(h) => <List.Item><Typography.Text copyable>{h}</Typography.Text></List.Item>} />
          </Col>
          <Col xs={24} md={12}>
            <Typography.Text strong>Lời kêu gọi hành động</Typography.Text>
            <List size="small" dataSource={result.ctas || []}
                  renderItem={(c) => <List.Item><Typography.Text copyable>{c}</Typography.Text></List.Item>} />
          </Col>
        </Row>
      ),
    },
    {
      key: 'hashtags',
      label: 'Hashtag',
      children: (
        <>
          <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
            Bấm vào tag để chọn hoặc bỏ chọn.
          </Typography.Paragraph>
          {Array.isArray(result.hashtags) ? (
            <div>{result.hashtags.map((h) => <Tag key={h}>{h}</Tag>)}</div>
          ) : HASHTAG_GROUPS.map((g) => (result.hashtags?.[g.key]?.length > 0 && (
            <div key={g.key} style={{ marginBottom: 8 }}>
              <span style={{ display: 'inline-block', width: 90, color: '#71717a' }}>{g.label}</span>
              {result.hashtags[g.key].map((h) => (
                <Tag.CheckableTag key={h} checked={pickedTags.includes(h)} onChange={() => toggleTag(h)}
                                  style={{ border: '1px solid #d9d9d9' }}>
                  {pickedTags.includes(h) && <CheckOutlined />} {h}
                </Tag.CheckableTag>
              ))}
            </div>
          )))}
          <Button size="small" type="primary" style={{ marginTop: 8 }} disabled={!pickedTags.length}
                  onClick={() => use({ hashtags: pickedTags.join(' ') }, 'hashtag')}>
            Dùng {pickedTags.length} hashtag đã chọn
          </Button>
        </>
      ),
    },
    {
      key: 'more',
      label: 'Gợi ý thêm',
      children: (
        <Space direction="vertical" style={{ width: '100%' }}>
          {result.angle && <div><b>Góc tiếp cận:</b> {result.angle}</div>}
          {result.best_time && <div><b>Giờ đăng đề xuất:</b> {result.best_time}</div>}
          {result.visual_ideas?.length > 0 && (
            <div>
              <b>Ý tưởng hình ảnh:</b>
              <ul style={{ margin: '4px 0', paddingLeft: 20 }}>{result.visual_ideas.map((v) => <li key={v}>{v}</li>)}</ul>
            </div>
          )}
          {result.tips?.length > 0 && (
            <div>
              <b>Lưu ý:</b>
              <ul style={{ margin: '4px 0', paddingLeft: 20 }}>{result.tips.map((v) => <li key={v}>{v}</li>)}</ul>
            </div>
          )}
          <Button size="small" onClick={() => use({ note: [
            result.angle && `Góc tiếp cận: ${result.angle}`,
            result.best_time && `Giờ đăng: ${result.best_time}`,
            result.visual_ideas?.length && `Hình ảnh: ${result.visual_ideas.join('; ')}`,
          ].filter(Boolean).join('\n') }, 'ghi chú')}>
            Lưu vào ô Ghi chú
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <Card size="small" style={{ background: '#faf5ff', borderColor: '#ddd6fe', marginBottom: 16 }}
          title={<Space><RobotOutlined style={{ color: '#6d28d9' }} />AI gợi ý nội dung</Space>}>
      <Space.Compact style={{ width: '100%' }}>
        <Input placeholder="Chủ đề, ví dụ: ra mắt món cà phê muối mùa đông" value={topic}
               onChange={(e) => setTopic(e.target.value)} onPressEnter={run} />
        <Button type="primary" loading={loading} onClick={run}>{result ? 'Gợi ý lại' : 'Gợi ý'}</Button>
      </Space.Compact>

      <Collapse ghost size="small" style={{ marginTop: 4 }} items={[{
        key: 'adv',
        label: <Typography.Text type="secondary">Tùy chọn để AI viết sát hơn (đối tượng, mục tiêu, thông tin chính…)</Typography.Text>,
        children: (
          <Row gutter={[12, 8]}>
            <Col xs={24} md={8}>
              <div style={{ fontSize: 12, marginBottom: 2 }}>Mục tiêu</div>
              <Select value={opts.goal} onChange={setOpt('goal')} options={toOptions(GOALS)} style={{ width: '100%' }} />
            </Col>
            <Col xs={12} md={8}>
              <div style={{ fontSize: 12, marginBottom: 2 }}>Giọng văn</div>
              <Select value={opts.tone} onChange={setOpt('tone')} options={toOptions(TONES)} style={{ width: '100%' }} />
            </Col>
            <Col xs={12} md={8}>
              <div style={{ fontSize: 12, marginBottom: 2 }}>Độ dài caption</div>
              <Select value={opts.length} onChange={setOpt('length')} options={LENGTHS} style={{ width: '100%' }} />
            </Col>
            <Col xs={24} md={12}>
              <div style={{ fontSize: 12, marginBottom: 2 }}>Đối tượng khán giả</div>
              <Input value={opts.audience} onChange={setOpt('audience')} placeholder="Ví dụ: dân văn phòng 22-30 tuổi ở TP.HCM" />
            </Col>
            <Col xs={24} md={12}>
              <div style={{ fontSize: 12, marginBottom: 2 }}>Thương hiệu / khách hàng</div>
              <Input value={opts.brand} onChange={setOpt('brand')} placeholder="Ví dụ: Mộc Cafe" />
            </Col>
            <Col span={24}>
              <div style={{ fontSize: 12, marginBottom: 2 }}>Thông tin chính cần nhắc (mỗi ý một dòng)</div>
              <Input.TextArea rows={3} value={opts.key_points} onChange={setOpt('key_points')}
                              placeholder={'Giảm 20% từ 10/12 đến 15/12\nMở cửa 7h-22h\nĐịa chỉ: 12 Lê Lợi, Q.1'} />
            </Col>
          </Row>
        ),
      }]} />

      {result && (
        <div style={{ marginTop: 8 }}>
          {result.source === 'mau' && (
            <Typography.Paragraph type="warning" style={{ fontSize: 12, marginBottom: 4 }}>
              Đang dùng gợi ý mẫu vì chưa cấu hình AI_API_KEY. Cài khóa AI để nhận nội dung viết riêng cho chủ đề.
            </Typography.Paragraph>
          )}
          <Tabs size="small" items={tabs} />
          <Button size="small" onClick={() => use({
            title: titleText(result.titles[0]),
            body: result.captions?.[0]?.text || result.caption,
            hashtags: pickedTags.join(' '),
          }, 'tiêu đề, caption và hashtag')}>
            Dùng nhanh: tiêu đề 1 + caption 1 + hashtag đã chọn
          </Button>
        </div>
      )}
    </Card>
  );
}
