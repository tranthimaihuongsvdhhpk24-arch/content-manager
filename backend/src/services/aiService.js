// Các tác vụ AI: gợi ý nội dung, kịch bản video, kế hoạch nội dung theo tháng, chấm điểm caption.
// Không có AI_API_KEY hoặc API lỗi → trả kết quả mẫu để demo không bị gián đoạn.

const CHANNEL_GUIDE = {
  Facebook: 'caption 80-150 từ, mở đầu gây tò mò, có lời kêu gọi tương tác',
  TikTok: 'caption ngắn dưới 40 từ, bắt trend, giọng trẻ trung',
  YouTube: 'tiêu đề chứa từ khóa, mô tả 2-3 câu tóm nội dung video',
  Website: 'tiêu đề chuẩn SEO, đoạn mô tả 50-80 từ',
};

const ROLE = 'Bạn là chuyên viên sáng tạo nội dung giàu kinh nghiệm của một công ty truyền thông Việt Nam.';
const JSON_ONLY = 'Chỉ trả về JSON hợp lệ, không thêm chữ nào khác ngoài JSON.';

// Gọi API Claude, trả về object JSON đã parse
async function callAI(prompt, maxTokens = 1500) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.AI_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: process.env.AI_MODEL || 'claude-haiku-5-5',
      max_tokens: maxTokens,
      messages: [{ role: 'user', content: prompt }],
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw new Error(`AI API trả về ${response.status}: ${await response.text()}`);
  const data = await response.json();
  const text = data.content.map((part) => part.text || '').join('');
  const start = Math.min(...['{', '['].map((c) => text.indexOf(c)).filter((i) => i >= 0));
  const end = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  return JSON.parse(text.slice(start, end + 1));
}

// Chạy tác vụ AI; lỗi hoặc chưa cấu hình → dùng kết quả mẫu
async function run(name, prompt, validate, fallback, maxTokens) {
  if (!process.env.AI_API_KEY) return { ...fallback(), source: 'mau' };
  try {
    const result = await callAI(prompt, maxTokens);
    if (!validate(result)) throw new Error('AI trả về sai định dạng');
    return { ...result, source: 'ai' };
  } catch (err) {
    console.error(`[AI:${name}] Lỗi, dùng kết quả mẫu:`, err.message);
    return { ...fallback(), source: 'mau' };
  }
}

const slugTag = (s) => '#' + (s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '') || 'noidung');

// 1. Gợi ý tiêu đề, caption, hashtag
function suggest({ topic, channel, tone, audience }) {
  const prompt = `${ROLE}
Viết gợi ý nội dung bằng tiếng Việt cho:
- Chủ đề: ${topic}
- Kênh: ${channel} (${CHANNEL_GUIDE[channel] || 'phù hợp với kênh'})
- Giọng văn: ${tone || 'thân thiện'}
- Đối tượng: ${audience || 'người dùng mạng xã hội Việt Nam'}
${JSON_ONLY} Dạng:
{"titles": ["tiêu đề 1", "tiêu đề 2", "tiêu đề 3"], "caption": "...", "hashtags": ["#tag1", "#tag2", "#tag3", "#tag4", "#tag5"]}`;

  return run('suggest', prompt, (r) => Array.isArray(r.titles) && r.caption, () => ({
    titles: [
      `${topic}: những điều bạn chưa biết`,
      `5 phút hiểu hết về ${topic}`,
      `Vì sao ai cũng nhắc đến ${topic}?`,
    ],
    caption: `Bạn đã thật sự hiểu về ${topic}? Cùng chúng mình khám phá những góc nhìn thú vị nhất trên ${channel} nhé! Đừng quên để lại bình luận chia sẻ suy nghĩ của bạn.`,
    hashtags: [slugTag(topic), '#xuhuong', '#kienthuc', `#${String(channel).toLowerCase()}`, '#viral'],
  }), 800);
}

// 2. Kịch bản video chia cảnh
function script({ topic, channel, duration = 60, tone }) {
  const prompt = `${ROLE}
Viết kịch bản video bằng tiếng Việt:
- Chủ đề: ${topic}
- Kênh: ${channel}
- Thời lượng: khoảng ${duration} giây
- Giọng văn: ${tone || 'thân thiện'}
Chia thành 4-8 cảnh. Cảnh đầu là "hook" giữ chân người xem trong 3 giây đầu; cảnh cuối có lời kêu gọi hành động.
${JSON_ONLY} Dạng:
{"title": "...", "hook": "câu mở đầu", "scenes": [{"time": "0-3s", "visual": "hình ảnh / góc quay", "voiceover": "lời thoại", "text_on_screen": "chữ trên màn hình"}], "cta": "lời kêu gọi", "music": "gợi ý nhạc nền", "props": ["đạo cụ cần chuẩn bị"]}`;

  return run('script', prompt, (r) => Array.isArray(r.scenes) && r.scenes.length, () => {
    const d = Number(duration) || 60;
    const t = (a, b) => `${Math.round(a * d)}-${Math.round(b * d)}s`;
    return {
      title: `${topic} trong ${d} giây`,
      hook: `Bạn có biết điều này về ${topic} không?`,
      scenes: [
        { time: t(0, 0.05), visual: 'Cận mặt người dẫn, nhìn thẳng camera', voiceover: `Bạn có biết điều này về ${topic} không?`, text_on_screen: 'BẠN CÓ BIẾT?' },
        { time: t(0.05, 0.3), visual: 'Cảnh toàn, giới thiệu bối cảnh', voiceover: `Hôm nay mình sẽ cho bạn thấy ${topic} thật sự như thế nào.`, text_on_screen: topic },
        { time: t(0.3, 0.6), visual: 'Chuỗi cảnh cận chi tiết, chuyển cảnh nhanh', voiceover: 'Điểm đầu tiên khiến mình bất ngờ là...', text_on_screen: 'Điểm 1' },
        { time: t(0.6, 0.85), visual: 'Người dẫn trải nghiệm thực tế', voiceover: 'Và đây mới là phần thú vị nhất.', text_on_screen: 'Điểm 2' },
        { time: t(0.85, 1), visual: 'Người dẫn chỉ tay vào nút theo dõi', voiceover: 'Theo dõi kênh để xem phần tiếp theo nhé!', text_on_screen: 'FOLLOW NGAY' },
      ],
      cta: 'Theo dõi kênh và bình luận trải nghiệm của bạn',
      music: 'Nhạc nền vui tươi, nhịp nhanh, không lời',
      props: ['Điện thoại hoặc máy quay', 'Micro cài áo', 'Đèn LED nhỏ'],
    };
  }, 2000);
}

// 3. Kế hoạch nội dung theo tháng
function plan({ month, goal, channels, count = 12, industry }) {
  const prompt = `${ROLE}
Lập kế hoạch nội dung cho tháng ${month} (định dạng YYYY-MM):
- Mục tiêu: ${goal}
- Lĩnh vực / khách hàng: ${industry || 'công ty truyền thông'}
- Kênh: ${channels.join(', ')}
- Số bài: ${count}
Rải đều các bài trong tháng, bám các dịp lễ hoặc sự kiện trong tháng ở Việt Nam nếu có, đa dạng định dạng.
format chỉ được là "post", "video" hoặc "image". channel phải là một trong các kênh đã cho.
${JSON_ONLY} Dạng:
{"theme": "chủ đề xuyên suốt tháng", "items": [{"date": "YYYY-MM-DD", "channel": "...", "format": "post", "title": "...", "idea": "mô tả ý tưởng 1-2 câu"}]}`;

  return run('plan', prompt, (r) => Array.isArray(r.items) && r.items.length, () => {
    const [y, m] = month.split('-').map(Number);
    const days = new Date(y, m, 0).getDate();
    const formats = ['post', 'video', 'image'];
    const ideas = [
      ['Hậu trường', 'Cho khán giả thấy quá trình làm việc thật của đội ngũ'],
      ['Mẹo hay', 'Chia sẻ một mẹo ngắn, dễ áp dụng ngay'],
      ['Câu chuyện khách hàng', 'Kể lại trải nghiệm của một khách hàng tiêu biểu'],
      ['Hỏi đáp', 'Trả lời câu hỏi được khán giả hỏi nhiều nhất'],
      ['Xu hướng', 'Bắt một xu hướng đang hot và liên hệ với thương hiệu'],
      ['Minigame', 'Tổ chức minigame nhỏ để tăng tương tác'],
    ];
    const n = Math.min(Number(count) || 12, 31);
    return {
      theme: goal,
      items: Array.from({ length: n }, (_, i) => {
        const [name, idea] = ideas[i % ideas.length];
        const dayOfMonth = Math.min(days, 1 + Math.floor((i * days) / n));
        return {
          date: `${month}-${String(dayOfMonth).padStart(2, '0')}`,
          channel: channels[i % channels.length],
          format: formats[i % formats.length],
          title: `${name}: ${goal}`,
          idea,
        };
      }),
    };
  }, 4000);
}

// 4. Chấm điểm và góp ý caption
function review({ caption, channel, goal }) {
  const prompt = `${ROLE}
Chấm điểm caption sau cho kênh ${channel}${goal ? `, mục tiêu: ${goal}` : ''}:
"""${caption}"""
Chấm thang 10 theo 4 tiêu chí: Thu hút (mở đầu có giữ chân không), Rõ ràng, Phù hợp kênh, Kêu gọi hành động.
${JSON_ONLY} Dạng:
{"score": 7.5, "criteria": [{"name": "Thu hút", "score": 8, "comment": "..."}], "strengths": ["..."], "improvements": ["..."], "rewrite": "phiên bản caption đã viết lại tốt hơn"}`;

  return run('review', prompt, (r) => typeof r.score === 'number' && Array.isArray(r.criteria), () => {
    const words = caption.trim().split(/\s+/).length;
    const hasCta = /(bình luận|comment|chia sẻ|share|theo dõi|follow|đăng ký|inbox|nhắn tin|click|xem ngay)/i.test(caption);
    const hasQuestion = caption.includes('?');
    const hasEmojiOrTag = /#|[\u{1F300}-\u{1FAFF}]/u.test(caption);
    const criteria = [
      { name: 'Thu hút', score: hasQuestion ? 8 : 6, comment: hasQuestion ? 'Có câu hỏi gợi tò mò' : 'Nên mở đầu bằng câu hỏi hoặc con số gây chú ý' },
      { name: 'Rõ ràng', score: words < 150 ? 8 : 6, comment: words < 150 ? 'Độ dài vừa phải' : 'Hơi dài, nên rút gọn' },
      { name: 'Phù hợp kênh', score: hasEmojiOrTag ? 8 : 6, comment: hasEmojiOrTag ? 'Có hashtag/emoji phù hợp mạng xã hội' : 'Nên thêm hashtag hoặc emoji' },
      { name: 'Kêu gọi hành động', score: hasCta ? 9 : 5, comment: hasCta ? 'Có lời kêu gọi rõ ràng' : 'Chưa có lời kêu gọi hành động' },
    ];
    const score = Math.round((criteria.reduce((s, c) => s + c.score, 0) / criteria.length) * 10) / 10;
    return {
      score,
      criteria,
      strengths: criteria.filter((c) => c.score >= 8).map((c) => c.comment),
      improvements: criteria.filter((c) => c.score < 8).map((c) => c.comment),
      rewrite: `${hasQuestion ? '' : 'Bạn đã thử chưa? '}${caption.trim()}${hasCta ? '' : ' Bình luận cho chúng mình biết suy nghĩ của bạn nhé!'}`,
    };
  }, 1500);
}

module.exports = { suggest, script, plan, review };
