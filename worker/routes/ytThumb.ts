import { Hono } from 'hono';
import type { ApiErrorResponse } from '../../src/types/api';

const ALLOWED_YT_THUMB_HOSTS = new Set([
  'i.ytimg.com',
  'img.youtube.com',
  'i1.ytimg.com',
  'i2.ytimg.com',
  'i3.ytimg.com',
  'i4.ytimg.com',
]);

function resolveExtension(contentType: string): 'webp' | 'png' | 'jpg' {
  const lower = contentType.toLowerCase();
  if (lower.includes('image/webp')) return 'webp';
  if (lower.includes('image/png')) return 'png';
  return 'jpg';
}

export const ytThumbRoute = new Hono<{ Bindings: Cloudflare.Env }>();

ytThumbRoute.get('/yt-thumb', async (c) => {
  const rawUrl = (c.req.query('url') ?? '').trim();
  if (!rawUrl) {
    const err: ApiErrorResponse = {
      ok: false,
      error: 'Missing required "url" query parameter.',
      code: 'MISSING_URL',
    };
    return c.json(err, 400);
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    const err: ApiErrorResponse = {
      ok: false,
      error: 'Malformed thumbnail URL.',
      code: 'INVALID_URL',
    };
    return c.json(err, 403);
  }

  const host = parsed.hostname.toLowerCase();
  if (
    parsed.protocol !== 'https:' ||
    parsed.username !== '' ||
    parsed.password !== '' ||
    !ALLOWED_YT_THUMB_HOSTS.has(host)
  ) {
    const err: ApiErrorResponse = {
      ok: false,
      error: 'Only HTTPS URLs from official YouTube thumbnail hosts (i.ytimg.com, img.youtube.com) are allowed.',
      code: 'HOST_NOT_ALLOWED',
    };
    return c.json(err, 403);
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        Accept: 'image/webp,image/png,image/jpeg,image/*;q=0.8',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (upstream.status === 404) {
      await upstream.body?.cancel();
      const err: ApiErrorResponse = {
        ok: false,
        error: 'YouTube thumbnail resolution not available for this video.',
        code: 'THUMBNAIL_NOT_FOUND',
      };
      return c.json(err, 404);
    }

    if (!upstream.ok || !upstream.body) {
      await upstream.body?.cancel();
      const err: ApiErrorResponse = {
        ok: false,
        error: `Upstream YouTube CDN returned HTTP ${upstream.status}.`,
        code: 'UPSTREAM_ERROR',
      };
      return c.json(err, 502);
    }

    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    const ext = resolveExtension(contentType);
    const downloadParam = (c.req.query('download') ?? '').toLowerCase();
    const shouldDownload = downloadParam === '1' || downloadParam === 'true';

    const headers = new Headers();
    headers.set('Content-Type', contentType);
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Cache-Control', 'public, max-age=3600');
    headers.set('Access-Control-Allow-Origin', '*');

    if (shouldDownload) {
      headers.set('Content-Disposition', `attachment; filename="yt-thumbnail.${ext}"`);
    }

    return new Response(upstream.body, {
      status: 200,
      headers,
    });
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === 'TimeoutError';
    const err: ApiErrorResponse = {
      ok: false,
      error: isTimeout
        ? 'Timed out fetching YouTube thumbnail.'
        : 'Failed to fetch YouTube thumbnail.',
      code: isTimeout ? 'UPSTREAM_TIMEOUT' : 'FETCH_FAILED',
    };
    return c.json(err, 502);
  }
});
