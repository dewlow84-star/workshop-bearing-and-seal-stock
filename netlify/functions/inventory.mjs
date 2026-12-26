import { getStore } from '@netlify/blobs';

const STORE_NAME = 'workshop-bearing-stock';
const KEY_NAME = 'warehouse-state-v2';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    }
  });
}

export default async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      }
    });
  }

  try {
    const store = getStore({ name: STORE_NAME, consistency: 'strong' });

    if (req.method === 'GET') {
      const data = await store.get(KEY_NAME, { type: 'json' });
      if (!data) {
        return jsonResponse({ exists: false, items: [], history: [], updatedAt: 0 });
      }
      return jsonResponse({ exists: true, ...data });
    }

    if (req.method === 'PUT' || req.method === 'POST') {
      const payload = await req.json();
      if (!payload || !Array.isArray(payload.items) || !Array.isArray(payload.history)) {
        return jsonResponse({ error: 'Format data tidak valid. Harus berisi array items dan history.' }, 400);
      }

      const nextState = {
        items: payload.items,
        history: payload.history,
        seeded: true,
        updatedAt: Date.now()
      };

      await store.setJSON(KEY_NAME, nextState);
      return jsonResponse({ ok: true, ...nextState });
    }

    return jsonResponse({ error: 'Method tidak didukung.' }, 405);
  } catch (err) {
    return jsonResponse(
      {
        error: 'Netlify Blobs belum aktif pada deployment ini.',
        detail: err?.message || String(err)
      },
      503
    );
  }
};
