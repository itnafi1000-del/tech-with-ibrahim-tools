import { Hono } from 'hono';
import type {
  ApiErrorResponse,
  ScreenshotRequest,
  ScreenshotResponse,
} from '../../src/types/api';
import { validatePublicHttpUrl } from '../lib/ssrf';

const MAX_REDIRECT_HOPS = 5;
const MAX_HTML_BYTES = 512 * 1024; // 512 KB bounded stream cap

function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_m, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code >= 32 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function toBase64Bytes(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function toSvgBase64DataUrl(svg: string): string {
  const bytes = new TextEncoder().encode(svg);
  return `data:image/svg+xml;base64,${toBase64Bytes(bytes)}`;
}

function extractAttribute(tag: string, attrName: string): string | null {
  const regex = new RegExp(
    `\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
    'i',
  );
  const match = regex.exec(tag);
  if (!match) return null;
  return match[1] ?? match[2] ?? match[3] ?? null;
}

function extractMetaContent(html: string, keys: string[]): string | null {
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of metaTags) {
    const nameAttr = (extractAttribute(tag, 'name') ?? '').toLowerCase();
    const propAttr = (extractAttribute(tag, 'property') ?? '').toLowerCase();
    if (keys.includes(nameAttr) || keys.includes(propAttr)) {
      const content = extractAttribute(tag, 'content');
      if (content && content.trim()) {
        return decodeHtmlEntities(content);
      }
    }
  }
  return null;
}

function extractFavicon(html: string, baseUrl: string): string | null {
  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
  for (const tag of linkTags) {
    const rel = (extractAttribute(tag, 'rel') ?? '').toLowerCase();
    if (rel.includes('icon')) {
      const href = extractAttribute(tag, 'href');
      if (href && href.trim()) {
        try {
          const resolved = new URL(href.trim(), baseUrl).toString();
          const check = validatePublicHttpUrl(resolved);
          if (check.ok) return check.url.toString();
        } catch {
          // Ignore malformed href
        }
      }
    }
  }
  return null;
}

function extractTitle(html: string): string | null {
  const match = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (!match) return null;
  const decoded = decodeHtmlEntities(match[1]);
  return decoded || null;
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length === maxLines) {
          lines[maxLines - 1] = lines[maxLines - 1].slice(0, Math.max(1, maxChars - 3)) + '...';
          return lines;
        }
      }
      current = word.length > maxChars ? word.slice(0, maxChars - 3) + '...' : word;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function renderPreviewSvg(meta: {
  finalUrl: string;
  status: number;
  latencyMs: number;
  title: string;
  description: string;
}): string {
  const parsed = new URL(meta.finalUrl);
  const host = parsed.hostname;
  const displayUrl = meta.finalUrl.length > 86 ? `${meta.finalUrl.slice(0, 83)}...` : meta.finalUrl;
  const titleLines = wrapLines(meta.title || host, 42, 2);
  const descLines = wrapLines(
    meta.description || 'Live metadata preview captured safely via Tech With Ibrahim Tools.',
    68,
    3,
  );

  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="96" y="${250 + idx * 54}" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="40" font-weight="700" fill="#f8fafc">${escapeXml(line)}</text>`,
    )
    .join('\n  ');

  const descOffset = 270 + titleLines.length * 54;
  const descSvg = descLines
    .map(
      (line, idx) =>
        `<text x="96" y="${descOffset + idx * 34}" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="22" font-weight="400" fill="#cbd5e1">${escapeXml(line)}</text>`,
    )
    .join('\n  ');

  const statusColor = meta.status >= 200 && meta.status < 400 ? '#10b981' : '#f59e0b';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${escapeXml(meta.title || host)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#1e293b"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="100%" stop-color="#818cf8"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="48" y="48" width="1104" height="534" rx="24" fill="#0b1220" stroke="#334155" stroke-width="2"/>
  <rect x="48" y="48" width="1104" height="56" rx="24" fill="#111c33"/>
  <rect x="48" y="84" width="1104" height="20" fill="#111c33"/>
  <circle cx="88" cy="76" r="7" fill="#ef4444"/>
  <circle cx="112" cy="76" r="7" fill="#f59e0b"/>
  <circle cx="136" cy="76" r="7" fill="#10b981"/>
  <rect x="172" y="61" width="760" height="30" rx="8" fill="#1e293b"/>
  <text x="190" y="81" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" fill="#94a3b8">${escapeXml(displayUrl)}</text>
  <rect x="954" y="61" width="166" height="30" rx="8" fill="#0f172a" stroke="${statusColor}" stroke-width="1.5"/>
  <text x="1037" y="81" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" font-weight="600" fill="${statusColor}">HTTP ${meta.status} • ${meta.latencyMs}ms</text>
  <rect x="96" y="150" width="120" height="6" rx="3" fill="url(#accent)"/>
  <text x="96" y="190" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18" font-weight="600" fill="#38bdf8">${escapeXml(host)}</text>
  ${titleSvg}
  ${descSvg}
  <line x1="96" y1="510" x2="1104" y2="510" stroke="#1e293b" stroke-width="2"/>
  <text x="96" y="548" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="16" font-weight="600" fill="#94a3b8">Tech With Ibrahim Tools — SSRF-Safe Webpage Preview</text>
  <text x="1104" y="548" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="14" fill="#64748b">1200x630 Vector Card</text>
</svg>`;
}

async function readBoundedHtml(res: Response): Promise<string> {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (total < MAX_HTML_BYTES) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const remaining = MAX_HTML_BYTES - total;
      const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
      chunks.push(slice);
      total += slice.byteLength;
      if (total >= MAX_HTML_BYTES) {
        await reader.cancel();
        break;
      }
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder('utf-8', { fatal: false }).decode(combined);
}

async function resolveSafePageResponse(startUrl: string): Promise<
  | { ok: true; finalUrl: string; res: Response }
  | { ok: false; status: 400 | 502; error: string; code: string }
> {
  let currentUrl = startUrl;

  for (let step = 0; step <= MAX_REDIRECT_HOPS; step++) {
    let res: Response;
    try {
      res = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent': 'TechWithIbrahimTools-Preview/1.0',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(8000),
      });
    } catch (error) {
      const isTimeout = error instanceof Error && error.name === 'TimeoutError';
      return {
        ok: false,
        status: 502,
        error: isTimeout
          ? 'Target webpage timed out after 8 seconds.'
          : 'Unable to reach the target webpage.',
        code: isTimeout ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_UNREACHABLE',
      };
    }

    const isRedirect = res.status >= 300 && res.status < 400;
    const location = res.headers.get('location');

    if (isRedirect && location) {
      await res.body?.cancel();
      if (step === MAX_REDIRECT_HOPS) {
        break;
      }

      let resolved: string;
      try {
        resolved = new URL(location, currentUrl).toString();
      } catch {
        return {
          ok: false,
          status: 502,
          error: 'Upstream returned an invalid redirect URL.',
          code: 'INVALID_REDIRECT',
        };
      }
      const check = validatePublicHttpUrl(resolved);
      if (!check.ok) {
        return {
          ok: false,
          status: 400,
          error: `Redirect blocked by SSRF protection: ${check.error}`,
          code: 'SSRF_BLOCKED',
        };
      }
      currentUrl = check.url.toString();
      continue;
    }

    return { ok: true, finalUrl: currentUrl, res };
  }

  return {
    ok: false,
    status: 502,
    error: 'Too many redirects while fetching target webpage.',
    code: 'TOO_MANY_REDIRECTS',
  };
}

async function fetchMetadataWithSafeRedirects(startUrl: string): Promise<
  | {
      ok: true;
      finalUrl: string;
      status: number;
      latencyMs: number;
      title: string;
      description: string;
      ogImage: string | null;
      favicon: string | null;
      svg: string;
    }
  | { ok: false; status: 400 | 502; error: string; code: string }
> {
  const startedAt = Date.now();
  const resolved = await resolveSafePageResponse(startUrl);
  if (!resolved.ok) {
    return resolved;
  }

  const { finalUrl: currentUrl, res: finalRes } = resolved;

  const contentType = (finalRes.headers.get('content-type') ?? '').toLowerCase();
  const isHtmlLike =
    contentType === '' ||
    contentType.includes('text/html') ||
    contentType.includes('application/xhtml+xml') ||
    contentType.includes('text/plain');

  let html = '';
  if (isHtmlLike) {
    html = await readBoundedHtml(finalRes);
  } else {
    await finalRes.body?.cancel();
  }

  const latencyMs = Math.max(1, Date.now() - startedAt);
  const parsedUrl = new URL(currentUrl);
  const title =
    extractMetaContent(html, ['og:title', 'twitter:title']) ??
    extractTitle(html) ??
    parsedUrl.hostname;
  const description =
    extractMetaContent(html, ['description', 'og:description', 'twitter:description']) ??
    `HTTP ${finalRes.status} (${contentType || 'webpage'}) from ${parsedUrl.hostname}`;

  const rawOgImage = extractMetaContent(html, ['og:image', 'twitter:image']);
  let ogImage: string | null = null;
  if (rawOgImage) {
    try {
      const resolvedOg = new URL(rawOgImage, currentUrl).toString();
      const check = validatePublicHttpUrl(resolvedOg);
      if (check.ok) ogImage = check.url.toString();
    } catch {
      ogImage = null;
    }
  }

  const favicon = extractFavicon(html, currentUrl);
  const svg = renderPreviewSvg({
    finalUrl: currentUrl,
    status: finalRes.status,
    latencyMs,
    title,
    description,
  });

  return {
    ok: true,
    finalUrl: currentUrl,
    status: finalRes.status,
    latencyMs,
    title,
    description,
    ogImage,
    favicon,
    svg,
  };
}

async function handleScreenshotRequest(
  env: Cloudflare.Env | undefined,
  rawUrl: string,
  width: number,
  height: number,
): Promise<
  | { ok: true; response: ScreenshotResponse; svg?: string }
  | { ok: false; status: 400 | 502; error: string; code: string }
> {
  const check = validatePublicHttpUrl(rawUrl);
  if (!check.ok) {
    return {
      ok: false,
      status: 400,
      error: check.error,
      code: 'INVALID_URL',
    };
  }

  const targetUrl = check.url.toString();

  if (env?.BROWSER) {
    try {
      const browserRes = await env.BROWSER.fetch('https://browser.internal/screenshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl, width, height }),
      });

      if (browserRes.ok) {
        const contentType = (browserRes.headers.get('content-type') ?? '').toLowerCase();
        if (contentType.includes('image/png')) {
          const bytes = new Uint8Array(await browserRes.arrayBuffer());
          return {
            ok: true,
            response: {
              ok: true,
              mode: 'browser-render',
              url: targetUrl,
              finalUrl: targetUrl,
              width,
              height,
              imageDataUrl: `data:image/png;base64,${toBase64Bytes(bytes)}`,
            },
          };
        }
        await browserRes.body?.cancel();
      } else {
        await browserRes.body?.cancel();
      }
    } catch {
      // Fall through to metadata preview when browser rendering service is unavailable
    }
  }

  const preview = await fetchMetadataWithSafeRedirects(targetUrl);
  if (!preview.ok) {
    return preview;
  }

  return {
    ok: true,
    svg: preview.svg,
    response: {
      ok: true,
      mode: 'metadata-preview',
      url: targetUrl,
      finalUrl: preview.finalUrl,
      status: preview.status,
      latencyMs: preview.latencyMs,
      title: preview.title,
      description: preview.description,
      ogImage: preview.ogImage,
      favicon: preview.favicon,
      previewSvgDataUrl: toSvgBase64DataUrl(preview.svg),
    },
  };
}

function clampViewport(raw: unknown, fallback: number, min: number, max: number): number {
  const num = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number.parseInt(raw, 10) : NaN;
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

export const screenshotRoute = new Hono<{ Bindings: Cloudflare.Env }>();

screenshotRoute.post('/screenshot', async (c) => {
  let body: ScreenshotRequest;
  try {
    body = (await c.req.json()) as ScreenshotRequest;
  } catch {
    const err: ApiErrorResponse = {
      ok: false,
      error: 'Invalid JSON request body.',
      code: 'INVALID_JSON',
    };
    return c.json(err, 400);
  }

  const rawUrl = typeof body?.url === 'string' ? body.url : '';
  const width = clampViewport(body?.width, 1280, 320, 1920);
  const height = clampViewport(body?.height, 720, 240, 1080);

  const result = await handleScreenshotRequest(c.env, rawUrl, width, height);
  if (!result.ok) {
    const err: ApiErrorResponse = {
      ok: false,
      error: result.error,
      code: result.code,
    };
    return c.json(err, result.status);
  }

  return c.json(result.response, 200);
});

screenshotRoute.get('/screenshot', async (c) => {
  const rawUrl = c.req.query('url') ?? '';
  const format = (c.req.query('format') ?? '').toLowerCase();
  const width = clampViewport(c.req.query('width'), 1280, 320, 1920);
  const height = clampViewport(c.req.query('height'), 720, 240, 1080);

  const result = await handleScreenshotRequest(c.env, rawUrl, width, height);
  if (!result.ok) {
    const err: ApiErrorResponse = {
      ok: false,
      error: result.error,
      code: result.code,
    };
    return c.json(err, result.status);
  }

  if (format === 'svg' && result.svg) {
    return new Response(result.svg, {
      status: 200,
      headers: {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
    });
  }

  return c.json(result.response, 200);
});
