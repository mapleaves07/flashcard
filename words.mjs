import { getStore } from '@netlify/blobs';

const KEY = 'words';

export default async (req) => {
  const store = getStore('tuvung');

  if (req.method === 'GET') {
    const data = await store.get(KEY, { type: 'json' });
    return Response.json(data || []);
  }

  if (req.method === 'POST') {
    let body;
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: 'Dữ liệu gửi lên không hợp lệ' }, { status: 400 });
    }
    if (!Array.isArray(body)) {
      return Response.json({ error: 'Dữ liệu phải là một mảng từ vựng' }, { status: 400 });
    }
    await store.setJSON(KEY, body);
    return Response.json({ ok: true, count: body.length });
  }

  return new Response('Method not allowed', { status: 405 });
};

export const config = { path: '/api/words' };
