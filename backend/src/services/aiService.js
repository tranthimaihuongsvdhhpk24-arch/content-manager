// Các tác vụ AI: gợi ý nội dung, kịch bản video, kế hoạch nội dung theo tháng, chấm điểm caption.
// Không có AI_API_KEY hoặc API lỗi → trả kết quả mẫu để demo không bị gián đoạn.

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

// Hướng dẫn chi tiết cho từng kênh, đưa vào yêu cầu gửi AI
const CHANNEL_DETAIL = {
  Facebook: 'Caption 100-200 từ, chia đoạn ngắn 1-3 câu, dùng emoji đầu dòng vừa phải, có thể dùng gạch đầu dòng liệt kê lợi ích. 3-6 hashtag. Khung giờ vàng thường 11h-13h và 19h-22h.',
  TikTok: 'Caption ngắn 15-40 từ, câu đầu phải gây tò mò ngay, giọng trẻ, có thể dùng từ lóng phổ biến vừa phải. 4-8 hashtag gồm cả tag trend lẫn tag ngách. Khung giờ vàng thường 12h và 19h-23h.',
  YouTube: 'Tiêu đề 50-70 ký tự chứa từ khóa chính ở đầu. Phần mô tả 120-250 từ: 2 câu tóm tắt, các mốc nội dung chính, lời kêu gọi đăng ký. 3-5 hashtag. Khung giờ đăng thường 17h-20h.',
  Website: 'Tiêu đề chuẩn SEO 50-65 ký tự chứa từ khóa chính, đoạn mở bài 60-100 từ trả lời ngay nhu cầu người đọc, có gợi ý các tiêu đề phụ H2. Hashtag dùng như từ khóa SEO.',
};

const LENGTH_GUIDE = { short: 'ngắn hơn mức thông thường', medium: 'độ dài vừa phải', long: 'dài và chi tiết hơn mức thông thường' };
const FORMAT_LABEL = { post: 'bài viết', video: 'video', image: 'hình ảnh / infographic' };

// 1. Gợi ý nội dung đầy đủ: tiêu đề, câu mở đầu, nhiều phiên bản caption, CTA, hashtag theo nhóm, giờ đăng
function suggest({ topic, channel, tone, audience, goal, format, key_points, brand, length }) {
  const prompt = `${ROLE}
Bạn nắm rõ thuật toán và văn hóa từng nền tảng mạng xã hội ở Việt Nam, viết tiếng Việt tự nhiên, có cảm xúc, tránh sáo rỗng và tránh lặp từ.

THÔNG TIN BÀI:
- Chủ đề: ${topic}
- Kênh: ${channel}. Yêu cầu riêng của kênh: ${CHANNEL_DETAIL[channel] || 'phù hợp với kênh'}
- Định dạng: ${FORMAT_LABEL[format] || 'bài viết'}
- Mục tiêu: ${goal || 'tăng tương tác'}
- Đối tượng: ${audience || 'người dùng mạng xã hội Việt Nam 18-35 tuổi'}
- Giọng văn: ${tone || 'thân thiện'}
- Thương hiệu: ${brand || 'không nêu'}
- Thông tin chính bắt buộc nhắc tới: ${key_points || 'không có, tự đề xuất nội dung hấp dẫn và chính xác'}
- Độ dài caption: ${LENGTH_GUIDE[length] || LENGTH_GUIDE.medium}

YÊU CẦU:
1. "angle": 1-2 câu nêu góc tiếp cận / insight khán giả khiến bài này đáng xem.
2. "titles": 5 tiêu đề, mỗi cái một phong cách khác nhau: Tò mò, Con số, Câu hỏi, Cảm xúc, Lợi ích.
3. "hooks": 3 câu mở đầu giữ chân người xem trong 3 giây đầu.
4. "captions": 3 phiên bản caption HOÀN CHỈNH, sẵn sàng đăng, mỗi bản một phong cách: Kể chuyện, Ngắn gọn súc tích, Thuyết phục hành động. Mỗi bản có mở đầu thu hút, thân bài có giá trị cụ thể (không nói chung chung), kết bằng lời kêu gọi hành động. Dùng xuống dòng "\\n" để chia đoạn, emoji phù hợp kênh. Không đặt hashtag trong caption.
5. "ctas": 3 lời kêu gọi hành động khác nhau phù hợp mục tiêu.
6. "hashtags": chia 3 nhóm: "popular" (3-4 tag phổ biến), "niche" (3-4 tag ngách đúng chủ đề), "brand" (1-2 tag thương hiệu/chiến dịch). Tag tiếng Việt viết liền không dấu.
7. "best_time": khung giờ đăng đề xuất kèm lý do ngắn.
8. "visual_ideas": 3 ý tưởng hình ảnh / cảnh quay cụ thể cho bài.
9. "tips": 2-3 lưu ý để bài đạt hiệu quả tốt hơn.

${JSON_ONLY} Dạng:
{"angle": "...", "titles": [{"style": "Tò mò", "text": "..."}], "hooks": ["..."], "captions": [{"style": "Kể chuyện", "text": "..."}], "ctas": ["..."], "hashtags": {"popular": ["#..."], "niche": ["#..."], "brand": ["#..."]}, "best_time": "...", "visual_ideas": ["..."], "tips": ["..."]}`;

  const valid = (r) => Array.isArray(r.titles) && r.titles.length && Array.isArray(r.captions) && r.captions.length
    && r.hashtags && typeof r.hashtags === 'object';

  return run('suggest', prompt, valid, () => suggestFallback({ topic, channel, audience, goal, key_points, brand }), 3000);
}

// Gợi ý mẫu khi chưa có khóa AI: dựng từ thông tin người dùng nhập, đủ các phần như AI thật
function suggestFallback({ topic, channel, audience, goal, key_points, brand }) {
  const who = audience || 'bạn';
  const points = String(key_points || '').split(/[\n;,]+/).map((s) => s.trim()).filter(Boolean).slice(0, 4);
  const list = points.length
    ? points.map((p) => `✅ ${p}`).join('\n')
    : `✅ Những điều thú vị ít người để ý về ${topic}\n✅ Mẹo áp dụng được ngay\n✅ Kinh nghiệm thực tế từ đội ngũ của chúng mình`;
  const brandTag = brand ? slugTag(brand) : '#contenthub';
  const isSale = /bán|mua|đơn|doanh số|chuyển đổi/i.test(goal || '');
  const cta = isSale ? 'Inbox ngay để được tư vấn và nhận ưu đãi nhé!' : 'Bình luận cho chúng mình biết suy nghĩ của bạn nhé!';
  const times = {
    Facebook: '19h30-21h30 tối các ngày trong tuần: người dùng rảnh tay lướt mạng sau giờ làm.',
    TikTok: '20h-22h: lượng người xem TikTok cao nhất trong ngày.',
    YouTube: '17h-19h: video kịp được đề xuất trước khung giờ xem tối.',
    Website: '8h-10h sáng: người đọc tìm kiếm thông tin đầu giờ làm việc.',
  };

  return {
    angle: `Chạm vào nhu cầu thật của ${who}: ai cũng từng nghe về ${topic}, nhưng ít người biết cách tận dụng nó đúng. Bài viết mang lại góc nhìn cụ thể, dễ áp dụng.`,
    titles: [
      { style: 'Tò mò', text: `Sự thật về ${topic} mà ít ai nói cho bạn biết` },
      { style: 'Con số', text: `5 điều cần biết về ${topic} trước khi quá muộn` },
      { style: 'Câu hỏi', text: `${topic}: bạn đã thật sự hiểu đúng chưa?` },
      { style: 'Cảm xúc', text: `Mình đã thay đổi hoàn toàn sau khi thử ${topic}` },
      { style: 'Lợi ích', text: `${topic}: cách đơn giản để tiết kiệm thời gian mỗi ngày` },
    ],
    hooks: [
      `Dừng lại 3 giây! Nếu bạn quan tâm đến ${topic}, bài này dành cho bạn.`,
      `90% mọi người đang hiểu sai về ${topic}. Bạn có nằm trong số đó?`,
      `Mình ước gì đã biết điều này về ${topic} sớm hơn...`,
    ],
    captions: [
      {
        style: 'Kể chuyện',
        text: `Hồi mới bắt đầu, mình cũng nghĩ ${topic} chẳng có gì đặc biệt 🤔\n\nCho đến khi mình thực sự bắt tay vào làm và nhận ra mọi thứ khác hẳn những gì mình tưởng.\n\nĐây là những điều mình rút ra:\n${list}\n\nNếu bạn cũng đang tìm hiểu về ${topic}, hy vọng câu chuyện này giúp bạn đi nhanh hơn mình 💪\n\n👉 ${cta}`,
      },
      {
        style: 'Ngắn gọn súc tích',
        text: `${topic} - đơn giản hơn bạn nghĩ ✨\n\n${list}\n\n👉 ${cta}`,
      },
      {
        style: 'Thuyết phục hành động',
        text: `Bạn đang bỏ lỡ điều gì với ${topic}? 😮\n\nMỗi ngày trôi qua mà chưa thử là mỗi ngày bạn mất đi cơ hội.\n\n${list}\n\n🔥 Đừng chỉ lưu bài này lại. Hãy bắt đầu ngay hôm nay!\n\n👉 ${cta}`,
      },
    ],
    ctas: [
      cta,
      'Lưu bài này lại để xem khi cần nhé!',
      'Tag ngay một người bạn cũng cần biết điều này 👇',
    ],
    hashtags: {
      popular: ['#xuhuong', '#kienthuc', `#${String(channel).toLowerCase()}viet`],
      niche: [slugTag(topic), `${slugTag(topic)}vietnam`, '#meohay'],
      brand: [brandTag],
    },
    best_time: times[channel] || '19h-21h tối: thời điểm người dùng online nhiều nhất.',
    visual_ideas: [
      `Ảnh hoặc cảnh mở đầu cận cảnh, màu sắc nổi bật liên quan đến ${topic}`,
      'Infographic tóm tắt các ý chính, nền sáng, chữ lớn dễ đọc trên điện thoại',
      'Cảnh "trước - sau" hoặc so sánh để tăng sức thuyết phục',
    ],
    tips: [
      'Đặt thông điệp quan trọng nhất ở dòng đầu tiên vì phần sau dễ bị ẩn sau "Xem thêm".',
      'Trả lời bình luận trong 1 giờ đầu để tăng tương tác và độ phủ bài.',
      'Gợi ý mẫu: hãy cấu hình AI_API_KEY để nhận nội dung viết riêng cho chủ đề này.',
    ],
  };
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
