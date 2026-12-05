import { useState } from 'react';
import { App, Input, Modal } from 'antd';
import api, { errorMessage } from '../api';
import { STATUS_MAP } from '../constants';

// Đổi trạng thái bài. Khi trả bài (review → in_progress) sẽ hỏi lý do.
// Trả về { change(content, transition), modal } — nhớ render {modal}.
export default function useStatusChange(onChanged) {
  const { message } = App.useApp();
  const [pending, setPending] = useState(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  const send = async (content, to, comment) => {
    setLoading(true);
    try {
      const { data } = await api.patch(`/contents/${content.id}/status`, { status: to, comment });
      message.success(`Đã chuyển sang "${STATUS_MAP[to].label}"`);
      onChanged?.(data);
      return true;
    } catch (err) {
      message.error(errorMessage(err));
      return false;
    } finally {
      setLoading(false);
    }
  };

  const change = (content, transition) => {
    if (transition.reject) {
      setReason('');
      setPending({ content, to: transition.to });
    } else {
      send(content, transition.to, null);
    }
  };

  const modal = (
    <Modal open={!!pending} title="Trả bài về để sửa" okText="Trả bài" cancelText="Hủy"
           confirmLoading={loading} okButtonProps={{ danger: true, disabled: !reason.trim() }}
           onCancel={() => setPending(null)}
           onOk={async () => {
             if (await send(pending.content, pending.to, reason)) setPending(null);
           }}>
      <p>Bài: <b>{pending?.content.title}</b></p>
      <Input.TextArea rows={3} placeholder="Lý do cần sửa (bắt buộc)"
                      value={reason} onChange={(e) => setReason(e.target.value)} />
    </Modal>
  );

  return { change, modal };
}
