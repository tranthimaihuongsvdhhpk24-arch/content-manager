import { useEffect, useState } from 'react';
import { App, Button, Col, DatePicker, Form, Input, Modal, Row, Select } from 'antd';
import { StarOutlined } from '@ant-design/icons';
import CaptionReview from './CaptionReview';
import dayjs from 'dayjs';
import api, { errorMessage } from '../api';
import { FORMATS } from '../constants';
import { useAuth } from '../auth';
import AiSuggestBox from './AiSuggestBox';

const toDate = (v) => (v ? dayjs(v) : null);
const fromDate = (v) => (v ? v.format('YYYY-MM-DD') : null);

// Form thêm / sửa bài. content = null → thêm mới
export default function ContentForm({ open, content, channels, users, onClose, onSaved }) {
  const { message } = App.useApp();
  const { user } = useAuth();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [review, setReview] = useState(null);
  const channelId = Form.useWatch('channel_id', form);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    if (content) {
      form.setFieldsValue({
        ...content,
        publish_date: toDate(content.publish_date),
        deadline: toDate(content.deadline),
      });
    } else {
      form.setFieldsValue({ format: 'post', assignee_id: user.id });
    }
  }, [open, content]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    const values = await form.validateFields();
    const payload = {
      ...values,
      assignee_id: values.assignee_id ?? null, // bỏ chọn người phụ trách → gửi null
      publish_date: fromDate(values.publish_date),
      deadline: fromDate(values.deadline),
    };
    setSaving(true);
    try {
      const { data } = content
        ? await api.put(`/contents/${content.id}`, payload)
        : await api.post('/contents', payload);
      message.success(content ? 'Đã cập nhật bài' : 'Đã tạo bài');
      onSaved(data);
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const channelName = channels.find((c) => c.id === channelId)?.name;

  const reviewCaption = async () => {
    const caption = form.getFieldValue('body');
    if (!caption || !caption.trim()) return message.warning('Nhập caption trước khi chấm');
    if (!channelName) return message.warning('Chọn kênh trước');
    setReviewing(true);
    try {
      const { data } = await api.post('/ai/review', { caption, channel: channelName, content_id: content?.id });
      setReview(data);
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setReviewing(false);
    }
  };

  return (
    <Modal open={open} title={content ? 'Sửa bài' : 'Thêm bài mới'} width={760}
           onCancel={onClose} onOk={submit} okText="Lưu" cancelText="Hủy"
           confirmLoading={saving} destroyOnClose>
      <Form form={form} layout="vertical">
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name="channel_id" label="Kênh" rules={[{ required: true, message: 'Chọn kênh' }]}>
              <Select placeholder="Chọn kênh" options={channels.map((c) => ({ value: c.id, label: c.name }))} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="format" label="Định dạng">
              <Select options={FORMATS} />
            </Form.Item>
          </Col>
        </Row>

        <AiSuggestBox channelName={channelName} contentId={content?.id}
                      onUse={(v) => form.setFieldsValue(v)} />

        <Form.Item name="title" label="Tiêu đề" rules={[{ required: true, message: 'Nhập tiêu đề' }]}>
          <Input maxLength={255} />
        </Form.Item>
        <Form.Item name="body" label="Caption / kịch bản" style={{ marginBottom: 4 }}>
          <Input.TextArea rows={4} />
        </Form.Item>
        <div style={{ textAlign: 'right', marginBottom: 16 }}>
          <Button size="small" icon={<StarOutlined />} loading={reviewing} onClick={reviewCaption}>
            AI chấm điểm caption
          </Button>
        </div>
        <Modal open={!!review} title="Kết quả chấm điểm caption" footer={null} width={680}
               onCancel={() => setReview(null)}>
          <CaptionReview result={review}
                         onUseRewrite={(text) => { form.setFieldValue('body', text); setReview(null); }} />
        </Modal>
        <Form.Item name="hashtags" label="Hashtag">
          <Input placeholder="#tag1 #tag2" />
        </Form.Item>
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item name="assignee_id" label="Người phụ trách">
              <Select allowClear options={users.map((u) => ({ value: u.id, label: u.full_name }))} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="deadline" label="Deadline">
              <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="publish_date" label="Ngày đăng dự kiến"
                       dependencies={['deadline']}
                       rules={[({ getFieldValue }) => ({
                         validator(_, v) {
                           const d = getFieldValue('deadline');
                           if (!v || !d || !d.isAfter(v, 'day')) return Promise.resolve();
                           return Promise.reject(new Error('Phải sau hoặc bằng deadline'));
                         },
                       })]}>
              <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item name="note" label="Ghi chú">
          <Input.TextArea rows={2} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
