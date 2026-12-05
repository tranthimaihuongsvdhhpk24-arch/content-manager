import { useEffect, useState } from 'react';
import { App, Button, Col, DatePicker, Form, Input, Modal, Row, Select, Typography, Upload } from 'antd';
import { InboxOutlined, StarOutlined } from '@ant-design/icons';
import CaptionReview from './CaptionReview';
import Attachments, { ALLOWED_EXT, MAX_SIZE_MB } from './Attachments';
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
  const [pending, setPending] = useState([]);   // file đã chọn, chờ tải lên khi bấm Lưu
  const [existing, setExisting] = useState(null); // bài đang sửa, kèm danh sách file đã có
  const channelId = Form.useWatch('channel_id', form);
  const formatValue = Form.useWatch('format', form);

  // Kiểm tra file ngay khi chọn, giống quy định ở backend
  const beforeUpload = (file) => {
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!ALLOWED_EXT.includes(ext)) {
      message.error(`Không hỗ trợ file ${ext}`);
      return Upload.LIST_IGNORE;
    }
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      message.error(`${file.name} vượt quá ${MAX_SIZE_MB} MB`);
      return Upload.LIST_IGNORE;
    }
    return false; // không tải ngay, chờ bấm Lưu
  };

  // Tải lần lượt các file đã chọn lên bài vừa lưu
  const uploadPending = async (contentId) => {
    let failed = 0;
    for (let i = 0; i < pending.length; i += 1) {
      const f = pending[i];
      const body = new FormData();
      body.append('file', f.originFileObj || f);
      message.loading({ key: 'up', content: `Đang tải file ${i + 1}/${pending.length}: ${f.name}`, duration: 0 });
      try {
        await api.post(`/attachments/content/${contentId}`, body);
      } catch (err) {
        failed += 1;
        message.error(`${f.name}: ${errorMessage(err)}`);
      }
    }
    message.destroy('up');
    return failed;
  };

  const reloadExisting = () =>
    api.get(`/contents/${content.id}`).then((r) => setExisting(r.data)).catch(() => {});

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    setPending([]);
    setExisting(content || null);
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
      const failed = pending.length ? await uploadPending(data.id) : 0;
      const uploaded = pending.length - failed;
      message.success(`${content ? 'Đã cập nhật bài' : 'Đã tạo bài'}${uploaded ? `, đã tải lên ${uploaded} file` : ''}`);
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
    <Modal open={open} title={content ? 'Sửa bài' : 'Thêm bài mới'} width={760} maskClosable={false}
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

        <AiSuggestBox channelName={channelName} format={formatValue} contentId={content?.id}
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

        <Form.Item label="Ảnh / video / file đính kèm">
          {existing?.attachments?.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <Typography.Text type="secondary">File đã có:</Typography.Text>
              <Attachments content={existing} canUpload={false} onChanged={reloadExisting} />
            </div>
          )}
          <Upload.Dragger multiple listType="picture" fileList={pending} beforeUpload={beforeUpload}
                          onChange={({ fileList }) => setPending(fileList)}
                          accept={ALLOWED_EXT.join(',')}>
            <p className="ant-upload-drag-icon"><InboxOutlined /></p>
            <p className="ant-upload-text">Bấm hoặc kéo thả ảnh, video, file vào đây</p>
            <p className="ant-upload-hint">
              Chọn được nhiều file, mỗi file tối đa {MAX_SIZE_MB} MB. File sẽ được tải lên khi bấm Lưu.
            </p>
          </Upload.Dragger>
        </Form.Item>
      </Form>
    </Modal>
  );
}
