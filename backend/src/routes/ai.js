const router = require('express').Router();
const pool = require('../config/db');
const ai = require('../services/aiService');
const { wrap, HttpError } = require('../utils');

const required = (value, message) => {
  if (value === undefined || value === null || !String(value).trim()) throw new HttpError(400, message);
};

// Lưu lại lịch sử mỗi lần dùng AI
async function log(req, type, input, result, contentId = null) {
  await pool.query(
    'INSERT INTO ai_suggestions (content_id, user_id, prompt, result) VALUES (?, ?, ?, ?)',
    [contentId || null, req.user.id, JSON.stringify({ type, ...input }), JSON.stringify(result)]
  );
}

// POST /api/ai/suggest
// { topic, channel, tone?, audience?, goal?, format?, key_points?, brand?, length?, content_id? }
router.post('/suggest', wrap(async (req, res) => {
  const { topic, channel, tone, audience, goal, format, key_points, brand, length, content_id } = req.body;
  required(topic, 'Vui lòng nhập chủ đề');
  required(channel, 'Vui lòng chọn kênh');
  const clip = (s, n) => (s ? String(s).trim().slice(0, n) : undefined);
  const input = {
    topic: clip(topic, 300), channel, tone, format, length,
    audience: clip(audience, 200), goal: clip(goal, 200), key_points: clip(key_points, 1000), brand: clip(brand, 100),
  };
  const result = await ai.suggest(input);
  await log(req, 'suggest', input, result, content_id);
  res.json(result);
}));

// POST /api/ai/script  { topic, channel, duration?, tone? }
router.post('/script', wrap(async (req, res) => {
  const { topic, channel, duration = 60, tone } = req.body;
  required(topic, 'Vui lòng nhập chủ đề');
  required(channel, 'Vui lòng chọn kênh');
  const input = { topic: String(topic).trim(), channel, duration: Number(duration) || 60, tone };
  const result = await ai.script(input);
  await log(req, 'script', input, result);
  res.json(result);
}));

// POST /api/ai/plan  { month: 'YYYY-MM', goal, channels: [...], count?, industry? }
router.post('/plan', wrap(async (req, res) => {
  const { month, goal, channels, count = 12, industry } = req.body;
  if (!/^\d{4}-\d{2}$/.test(month || '')) throw new HttpError(400, 'Tháng không hợp lệ');
  required(goal, 'Vui lòng nhập mục tiêu');
  if (!Array.isArray(channels) || !channels.length) throw new HttpError(400, 'Chọn ít nhất một kênh');
  const n = Math.min(Math.max(Number(count) || 12, 1), 31);
  const input = { month, goal, channels, count: n, industry };
  const result = await ai.plan(input);
  await log(req, 'plan', input, result);
  res.json(result);
}));

// POST /api/ai/plan/apply  { items: [{date, channel, format, title, idea}] }
// Thêm hàng loạt các bài trong kế hoạch vào hệ thống ở trạng thái "Ý tưởng"
router.post('/plan/apply', wrap(async (req, res) => {
  const { items } = req.body;
  if (!Array.isArray(items) || !items.length) throw new HttpError(400, 'Chưa chọn bài nào');

  const [channels] = await pool.query('SELECT id, name FROM channels');
  const byName = Object.fromEntries(channels.map((c) => [c.name.toLowerCase(), c.id]));
  const conn = await pool.getConnection();
  let created = 0;
  try {
    await conn.beginTransaction();
    for (const it of items) {
      const channelId = byName[String(it.channel || '').toLowerCase()];
      if (!channelId || !it.title) continue;
      const format = ['post', 'video', 'image'].includes(it.format) ? it.format : 'post';
      const date = /^\d{4}-\d{2}-\d{2}$/.test(it.date || '') ? it.date : null;
      const [r] = await conn.query(
        `INSERT INTO contents (title, body, format, channel_id, assignee_id, created_by, publish_date, deadline, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, DATE_SUB(?, INTERVAL 2 DAY), ?)`,
        [String(it.title).slice(0, 255), it.idea || null, format, channelId, req.user.id, req.user.id,
         date, date, 'Tạo từ kế hoạch AI']
      );
      await conn.query(
        'INSERT INTO status_logs (content_id, from_status, to_status, changed_by, comment) VALUES (?, NULL, ?, ?, ?)',
        [r.insertId, 'idea', req.user.id, 'Tạo từ kế hoạch AI']
      );
      created += 1;
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  res.status(201).json({ created });
}));

// POST /api/ai/review  { caption, channel, goal?, content_id? }
router.post('/review', wrap(async (req, res) => {
  const { caption, channel, goal, content_id } = req.body;
  required(caption, 'Vui lòng nhập caption cần chấm');
  required(channel, 'Vui lòng chọn kênh');
  const input = { caption: String(caption).trim(), channel, goal };
  const result = await ai.review(input);
  await log(req, 'review', input, result, content_id);
  res.json(result);
}));

// GET /api/ai/history — 20 lần dùng AI gần nhất của người dùng
router.get('/history', wrap(async (req, res) => {
  const [rows] = await pool.query(
    'SELECT * FROM ai_suggestions WHERE user_id = ? ORDER BY id DESC LIMIT 20',
    [req.user.id]
  );
  res.json(rows.map((r) => ({ ...r, prompt: JSON.parse(r.prompt), result: JSON.parse(r.result) })));
}));

module.exports = router;
