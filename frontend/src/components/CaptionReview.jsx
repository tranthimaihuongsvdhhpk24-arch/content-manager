import { Button, Card, Col, Progress, Row, Typography } from 'antd';
import { CheckCircleOutlined, BulbOutlined } from '@ant-design/icons';

const color = (s) => (s >= 8 ? '#16a34a' : s >= 6 ? '#d97706' : '#dc2626');

// Hiển thị kết quả AI chấm điểm caption
export default function CaptionReview({ result, onUseRewrite }) {
  if (!result) return null;
  return (
    <div>
      {result.source === 'mau' && (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          (Chấm theo quy tắc cơ bản: chưa cấu hình AI_API_KEY)
        </Typography.Text>
      )}
      <Row gutter={16} align="middle" style={{ margin: '8px 0 16px' }}>
        <Col>
          <Progress type="dashboard" percent={result.score * 10} size={110}
                    strokeColor={color(result.score)} format={() => `${result.score}/10`} />
        </Col>
        <Col flex="auto">
          {result.criteria.map((c) => (
            <div key={c.name} style={{ marginBottom: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <b>{c.name}</b><span>{c.score}/10</span>
              </div>
              <Progress percent={c.score * 10} showInfo={false} size="small" strokeColor={color(c.score)} />
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>{c.comment}</Typography.Text>
            </div>
          ))}
        </Col>
      </Row>

      <Row gutter={16}>
        <Col xs={24} md={12}>
          <Typography.Title level={5}><CheckCircleOutlined style={{ color: '#16a34a' }} /> Điểm mạnh</Typography.Title>
          <ul style={{ paddingLeft: 20 }}>{result.strengths?.map((s) => <li key={s}>{s}</li>)}</ul>
        </Col>
        <Col xs={24} md={12}>
          <Typography.Title level={5}><BulbOutlined style={{ color: '#d97706' }} /> Cần cải thiện</Typography.Title>
          <ul style={{ paddingLeft: 20 }}>{result.improvements?.map((s) => <li key={s}>{s}</li>)}</ul>
        </Col>
      </Row>

      {result.rewrite && (
        <Card size="small" title="Bản viết lại đề xuất" style={{ background: '#faf5ff' }}
              extra={onUseRewrite && <Button size="small" type="primary" onClick={() => onUseRewrite(result.rewrite)}>Dùng bản này</Button>}>
          <Typography.Paragraph copyable style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{result.rewrite}</Typography.Paragraph>
        </Card>
      )}
    </div>
  );
}
