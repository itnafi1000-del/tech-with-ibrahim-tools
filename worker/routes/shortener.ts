import { Hono } from 'hono';
import type { ApiErrorResponse, ShortenRequest, ShortenResponse } from '../../src/types/api';
import { validatePublicHttpUrl } from '../lib/ssrf';

const BASE62_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const CODE_LENGTH = 7;
const MAX_MEMORY_LINKS = 1000;
const CACHE_ORIGIN = 'https://links.internal';

// Bounded FIFO fallback for local dev environments where KV is unbound and caches.default may be a no-op
const memoryLinkStore = new Map<string, string>();

interface StoredLinkRecord {
  url: string;
  createdAt: string;
}

function generateShortCode(): string {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    out += BASE62_ALPHABET[bytes[i] % BASE62_ALPHABET.length];
  }
  return out;
}

function rememberInMemory(code: string, url: string): void {
  if (memoryLinkStore.has(code)) {
    memoryLinkStore.delete(code);
  } else if (memoryLinkStore.size >= MAX_MEMORY_LINKS) {
    const oldestKey = memoryLinkStore.keys().next().value;
    if (oldestKey !== undefined) {
      memoryLinkStore.delete(oldestKey);
    }
  }
  memoryLinkStore.set(code, url);
}

function getDefaultCache(): Cache | null {
  try {
    if (typeof caches !== 'undefined' && 'default' in caches && caches.default) {
      return caches.default;
    }
  } catch {
    // Ignore when Cache API is unavailable
  }
  return null;
}

export const shortenerRoute = new Hono<{ Bindings: Cloudflare.Env }>();

shortenerRoute.post('/api/shorten', async (c) => {
  let body: ShortenRequest;
  try {
    body = (await c.req.json()) as ShortenRequest;
  } catch {
    const err: ApiErrorResponse = {
      ok: false,
      error: 'Invalid JSON request body.',
      code: 'INVALID_JSON',
    };
    return c.json(err, 400);
  }

  const rawUrl = typeof body?.url === 'string' ? body.url : '';
  const check = validatePublicHttpUrl(rawUrl);
  if (!check.ok) {
    const err: ApiErrorResponse = {
      ok: false,
      error: check.error,
      code: 'INVALID_URL',
    };
    return c.json(err, 400);
  }

  const targetUrl = check.url.toString();
  const code = generateShortCode();
  const record: StoredLinkRecord = {
    url: targetUrl,
    createdAt: new Date().toISOString(),
  };

  let mode: ShortenResponse['mode'] = 'memory';

  if (c.env?.LINKS_KV) {
    await c.env.LINKS_KV.put(`link:${code}`, JSON.stringify(record));
    mode = 'kv';
  } else {
    rememberInMemory(code, targetUrl);
    const cache = getDefaultCache();
    if (cache) {
      try {
        const cacheReq = new Request(`${CACHE_ORIGIN}/s/${code}`);
        const cacheRes = new Response(JSON.stringify(record), {
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'public, max-age=2592000',
          },
        });
        await cache.put(cacheReq, cacheRes);
        mode = 'cache';
      } catch {
        mode = 'memory';
      }
    }
  }

  const origin = new URL(c.req.url).origin;
  const payload: ShortenResponse = {
    ok: true,
    code,
    shortUrl: `${origin}/s/${code}`,
    targetUrl,
    mode,
  };

  return c.json(payload, 200);
});

shortenerRoute.get('/s/:code', async (c) => {
  const code = c.req.param('code')?.trim() ?? '';
  if (!/^[A-Za-z0-9]{4,16}$/.test(code)) {
    const err: ApiErrorResponse = {
      ok: false,
      error: 'Invalid short link code.',
      code: 'INVALID_CODE',
    };
    return c.json(err, 404);
  }

  let targetUrl: string | null = null;

  if (c.env?.LINKS_KV) {
    const raw = await c.env.LINKS_KV.get(`link:${code}`);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Partial<StoredLinkRecord>;
        if (typeof parsed.url === 'string') {
          targetUrl = parsed.url;
        }
      } catch {
        targetUrl = null;
      }
    }
  }

  if (!targetUrl) {
    const cache = getDefaultCache();
    if (cache) {
      try {
        const cached = await cache.match(new Request(`${CACHE_ORIGIN}/s/${code}`));
        if (cached) {
          const parsed = (await cached.json()) as Partial<StoredLinkRecord>;
          if (typeof parsed.url === 'string') {
            targetUrl = parsed.url;
          }
        }
      } catch {
        // Fall through to memory map
      }
    }
  }

  if (!targetUrl) {
    targetUrl = memoryLinkStore.get(code) ?? null;
  }

  if (!targetUrl) {
    const err: ApiErrorResponse = {
      ok: false,
      error: 'Short link not found or expired.',
      code: 'NOT_FOUND',
    };
    return c.json(err, 404);
  }

  const revalidated = validatePublicHttpUrl(targetUrl);
  if (!revalidated.ok) {
    const err: ApiErrorResponse = {
      ok: false,
      error: 'Stored target URL failed safety validation.',
      code: 'BLOCKED_TARGET',
    };
    return c.json(err, 403);
  }

  return c.redirect(revalidated.url.toString(), 302);
});
