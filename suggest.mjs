export default async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const apiKey = Netlify.env.get('ANTHROPIC_API_KEY');
  if (!apiKey) {
    return Response.json(
      { error: 'Chưa cấu hình ANTHROPIC_API_KEY trên Netlify (Site settings → Environment variables).' },
      { status: 500 }
    );
  }

  let word = '';
  try {
    const body = await req.json();
    word = (body.word || '').trim();
  } catch {
    return Response.json({ error: 'Dữ liệu gửi lên không hợp lệ' }, { status: 400 });
  }
  if (!word) {
    return Response.json({ error: 'Thiếu từ cần tra' }, { status: 400 });
  }

  try {
    const anthropicRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-5',
        max_tokens: 1200,
        tools: [{ type: 'web_search_20250305', name: 'web_search' }],
        messages: [
          {
            role: 'user',
            content: `Hãy tra cứu trên mạng (ví dụ tìm trên Google, từ điển online như Cambridge, Oxford...) để lấy nghĩa và một câu ví dụ tự nhiên cho từ vựng: "${word}".\nSau khi tra cứu xong, chỉ trả lời bằng DUY NHẤT một dòng JSON hợp lệ, không thêm chữ nào khác, không dùng dấu backtick markdown, không giải thích gì thêm, theo đúng định dạng:\n{"meaning": "nghĩa tiếng Việt ngắn gọn, dễ hiểu của từ này", "example": "một câu ví dụ tự nhiên có dùng từ này, dựa theo nguồn đã tra cứu"}\nNếu từ thuộc ngôn ngữ khác tiếng Việt, câu ví dụ nên viết bằng ngôn ngữ gốc của từ đó.`,
          },
        ],
      }),
    });

    if (!anthropicRes.ok) {
      const errText = await anthropicRes.text();
      return Response.json({ error: `Lỗi Anthropic API (${anthropicRes.status}): ${errText}` }, { status: 502 });
    }

    const data = await anthropicRes.json();
    const textBlocks = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text);
    if (textBlocks.length === 0) {
      return Response.json({ error: 'Không có phản hồi văn bản từ mô hình' }, { status: 502 });
    }
    const combined = textBlocks.join('\n').trim();
    const jsonMatch = combined.match(/\{[\s\S]*\}/);
    const cleaned = (jsonMatch ? jsonMatch[0] : combined).replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    return Response.json({ meaning: parsed.meaning || '', example: parsed.example || '' });
  } catch (e) {
    return Response.json({ error: 'Lỗi xử lý: ' + e.message }, { status: 500 });
  }
};

export const config = { path: '/api/suggest' };
