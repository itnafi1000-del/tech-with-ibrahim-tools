import { afterEach, describe, expect, it, vi } from 'vitest';
import app from '../../worker/index';
import { validatePublicHttpUrl } from '../../worker/lib/ssrf';
import type {
  AssistantResponse,
  CourierCheckResponse,
  HealthResponse,
  ScreenshotResponse,
  ShortenResponse,
} from '../../src/types/api';

describe('Worker SSRF Protection (validatePublicHttpUrl)', () => {
  const blockedVectors = [
    'http://localhost',
    'https://localhost:8080/admin',
    'http://sub.localhost/test',
    'http://127.0.0.1',
    'http://127.0.0.1:8787/api',
    'http://0.0.0.0',
    'http://[::]',
    'http://[::1]',
    'http://[::ffff:127.0.0.1]',
    'http://[::ffff:7f00:1]',
    'http://169.254.169.254/latest/meta-data/',
    'http://metadata.google.internal/computeMetadata/v1/',
    'http://10.0.0.1',
    'http://172.16.0.1',
    'http://192.168.1.1',
    'http://user:pass@example.com',
    'file:///etc/passwd',
    'ftp://example.com/file.txt',
    'http://intranet-server',
  ];

  it.each(blockedVectors)('blocks SSRF / unsafe URL: %s', (url) => {
    const result = validatePublicHttpUrl(url);
    expect(result.ok, `Expected ${url} to be blocked`).toBe(false);
  });

  const validVectors = [
    'https://example.com',
    'https://example.com/path?q=1',
    'http://1.1.1.1/dns-query',
    'https://[2606:4700:4700::1111]/',
  ];

  it.each(validVectors)('allows valid public URL: %s', (url) => {
    const result = validatePublicHttpUrl(url);
    expect(result.ok, `Expected ${url} to be allowed`).toBe(true);
  });
});

describe('Cloudflare Worker Hono API Routes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GET /api/health returns service status and bindings info', async () => {
    const res = await app.request('/api/health');
    expect(res.status).toBe(200);
    const json = (await res.json()) as HealthResponse;
    expect(json.ok).toBe(true);
    expect(json.service).toBe('tech-with-ibrahim-tools');
    expect(typeof json.bindings.linksKv).toBe('boolean');
    expect(typeof json.bindings.browser).toBe('boolean');
  });

  it('POST /api/shorten creates shortlink and GET /s/:code redirects 302; blocks SSRF targets', async () => {
    const badRes = await app.request('/api/shorten', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'http://127.0.0.1:8080' }),
    });
    expect(badRes.status).toBe(400);

    const goodRes = await app.request('/api/shorten', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/hello' }),
    });
    expect(goodRes.status).toBe(200);
    const data = (await goodRes.json()) as ShortenResponse;
    expect(data.ok).toBe(true);
    expect(data.code).toMatch(/^[A-Za-z0-9]{7}$/);

    const redirectRes = await app.request(`/s/${data.code}`);
    expect(redirectRes.status).toBe(302);
    expect(redirectRes.headers.get('location')).toBe('https://example.com/hello');
  });

  it('POST /api/courier-check validates BD numbers, detects operator, and returns demo breakdown', async () => {
    const badRes = await app.request('/api/courier-check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '12345' }),
    });
    expect(badRes.status).toBe(400);

    const goodRes = await app.request('/api/courier-check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '+8801711223344' }),
    });
    expect(goodRes.status).toBe(200);
    const data = (await goodRes.json()) as CourierCheckResponse;
    expect(data.ok).toBe(true);
    expect(data.normalizedPhone).toBe('01711223344');
    expect(data.operator).toBe('Grameenphone');
    expect(data.mode).toBe('demo');
    expect(data.couriers.map((c) => c.name)).toEqual(['Pathao', 'Steadfast', 'RedX']);
  });

  it('POST /api/expand rejects SSRF URLs and traces safe redirects', async () => {
    const ssrfRes = await app.request('/api/expand', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'http://[::ffff:7f00:1]/secret' }),
    });
    expect(ssrfRes.status).toBe(400);

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(null, {
          status: 301,
          headers: { Location: 'https://example.com/final' },
        }),
      )
      .mockResolvedValueOnce(new Response('OK', { status: 200 }));

    const okRes = await app.request('/api/expand', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.org/start' }),
    });
    expect(okRes.status).toBe(200);
    const json = (await okRes.json()) as {
      ok: boolean;
      finalUrl: string;
      hopCount: number;
    };
    expect(json.ok).toBe(true);
    expect(json.finalUrl).toBe('https://example.com/final');
    expect(json.hopCount).toBe(2);
  });

  it('POST & GET /api/screenshot blocks SSRF and returns XML-escaped SVG with strict CSP header', async () => {
    const ssrfRes = await app.request('/api/screenshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'http://169.254.169.254/latest/meta-data/' }),
    });
    expect(ssrfRes.status).toBe(400);

    const mockHtml = `<!doctype html><html><head><title>Safe &lt;Title&gt; "Test" &amp; Co</title><meta name="description" content="Desc &lt;script&gt;alert(1)&lt;/script&gt;"></head><body>Hi</body></html>`;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(mockHtml, {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }),
    );

    const jsonRes = await app.request('/api/screenshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com' }),
    });
    expect(jsonRes.status).toBe(200);
    const jsonData = (await jsonRes.json()) as ScreenshotResponse;
    expect(jsonData.ok).toBe(true);
    expect(jsonData.mode).toBe('metadata-preview');

    const svgRes = await app.request('/api/screenshot?url=https://example.com&format=svg');
    expect(svgRes.status).toBe(200);
    expect(svgRes.headers.get('content-type')).toContain('image/svg+xml');
    expect(svgRes.headers.get('content-security-policy')).toContain("default-src 'none'");
    expect(svgRes.headers.get('content-security-policy')).toContain('sandbox');
    const svgText = await svgRes.text();
    expect(svgText).not.toContain('<script>');
    expect(svgText).toContain('Safe &lt;Title&gt; &quot;Test&quot; &amp; Co');
    expect(svgText).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('GET /api/yt-thumb enforces YouTube thumbnail host allowlist', async () => {
    const blockedRes = await app.request('/api/yt-thumb?url=https://evil.example.com/a.jpg');
    expect(blockedRes.status).toBe(403);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(new Uint8Array([0xff, 0xd8, 0xff]), {
        status: 200,
        headers: { 'Content-Type': 'image/jpeg' },
      }),
    );

    const okRes = await app.request(
      '/api/yt-thumb?url=https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg&download=1',
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('content-disposition')).toContain(
      'filename="yt-thumbnail.jpg"',
    );
  });

  it('POST /api/ai/assistant returns matching tools and GET /api/whois validates domain', async () => {
    const aiRes = await app.request('/api/ai/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'convert banglish to bangla' }),
    });
    expect(aiRes.status).toBe(200);
    const aiJson = (await aiRes.json()) as AssistantResponse;
    expect(aiJson.ok).toBe(true);
    expect(aiJson.recommendations.length).toBeGreaterThan(0);
    expect(aiJson.recommendations.some((r) => r.id === 'banglish-to-bangla')).toBe(true);

    const whoisBad = await app.request('/api/whois?domain=localhost');
    expect(whoisBad.status).toBe(400);
  });
});
