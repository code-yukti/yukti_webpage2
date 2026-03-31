const fs = require('fs/promises');
const path = require('path');

const CONTENT_KEY = 'yukti-site-content';
const LOCAL_CONTENT_PATH = path.join(process.cwd(), 'data', 'content.json');
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'YUKTIADMIN2025';
const KV_REST_API_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const KV_REST_API_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const HAS_SHARED_KV = Boolean(KV_REST_API_URL && KV_REST_API_TOKEN);
const IS_VERCEL = Boolean(process.env.VERCEL);

function getStorageStatus(mode) {
  if (HAS_SHARED_KV) {
    return {
      mode: mode || 'kv',
      writable: true,
      sharedConfigured: true,
      warning: '',
    };
  }

  if (IS_VERCEL) {
    return {
      mode: mode || 'file',
      writable: false,
      sharedConfigured: false,
      warning: 'Shared saving is not configured on Vercel yet. Add ADMIN_PASSWORD, KV_REST_API_URL, and KV_REST_API_TOKEN to make admin edits publish for everyone.',
    };
  }

  return {
    mode: mode || 'file',
    writable: true,
    sharedConfigured: true,
    warning: '',
  };
}

async function readLocalContent() {
  const raw = await fs.readFile(LOCAL_CONTENT_PATH, 'utf8');
  return JSON.parse(raw);
}

async function writeLocalContent(content) {
  await fs.mkdir(path.dirname(LOCAL_CONTENT_PATH), { recursive: true });
  await fs.writeFile(LOCAL_CONTENT_PATH, `${JSON.stringify(content, null, 2)}\n`, 'utf8');
}

async function kvGet(key) {
  const res = await fetch(`${KV_REST_API_URL.replace(/\/$/, '')}/get/${encodeURIComponent(key)}`, {
    headers: { Authorization: `Bearer ${KV_REST_API_TOKEN}` },
  });
  if (!res.ok) {
    throw new Error(`KV get failed (${res.status})`);
  }
  const payload = await res.json();
  if (payload.error) {
    throw new Error(payload.error);
  }
  return payload.result;
}

async function kvSet(key, value) {
  const res = await fetch(`${KV_REST_API_URL.replace(/\/$/, '')}/set/${encodeURIComponent(key)}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KV_REST_API_TOKEN}` },
    body: value,
  });
  if (!res.ok) {
    throw new Error(`KV set failed (${res.status})`);
  }
  const payload = await res.json();
  if (payload.error) {
    throw new Error(payload.error);
  }
  return payload.result;
}

async function getSharedContent() {
  if (HAS_SHARED_KV) {
    const result = await kvGet(CONTENT_KEY);
    if (result) {
      return { content: JSON.parse(result), mode: 'kv' };
    }
    const fallbackContent = await readLocalContent();
    await kvSet(CONTENT_KEY, JSON.stringify(fallbackContent));
    return { content: fallbackContent, mode: 'kv' };
  }
  return { content: await readLocalContent(), mode: 'file' };
}

async function saveSharedContent(content) {
  if (HAS_SHARED_KV) {
    await kvSet(CONTENT_KEY, JSON.stringify(content));
    return 'kv';
  }

  if (process.env.VERCEL) {
    throw new Error('Shared writes on Vercel need KV env vars. Add KV_REST_API_URL and KV_REST_API_TOKEN.');
  }

  await writeLocalContent(content);
  return 'file';
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  try {
    if (req.method === 'GET') {
      const result = await getSharedContent();
      res.status(200).end(JSON.stringify({ ok: true, ...result, ...getStorageStatus(result.mode) }));
      return;
    }

    if (req.method === 'POST') {
      const providedPassword = String(req.headers['x-admin-password'] || '').trim();
      if (providedPassword !== ADMIN_PASSWORD) {
        res.status(401).end(JSON.stringify({ ok: false, error: 'Invalid admin password.' }));
        return;
      }

      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      if (body && body.action === 'verify') {
        res.status(200).end(JSON.stringify({ ok: true, ...getStorageStatus() }));
        return;
      }

      if (!body || typeof body.content !== 'object' || !body.content) {
        res.status(400).end(JSON.stringify({ ok: false, error: 'Missing content payload.' }));
        return;
      }

      const mode = await saveSharedContent(body.content);
      res.status(200).end(JSON.stringify({ ok: true, mode, ...getStorageStatus(mode) }));
      return;
    }

    res.setHeader('Allow', 'GET, POST');
    res.status(405).end(JSON.stringify({ ok: false, error: 'Method not allowed.' }));
  } catch (error) {
    res.status(500).end(JSON.stringify({ ok: false, error: error.message || 'Server error.' }));
  }
};
