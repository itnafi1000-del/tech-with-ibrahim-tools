import { Hono } from 'hono';
import type {
  ApiErrorResponse,
  ExpandRequest,
  ExpandResponse,
  RedirectHop,
} from '../../src/types/api';
import { validatePublicHttpUrl } from '../lib/ssrf';

const MAX_REDIRECT_HOPS = 10;

export const expandRoute = new Hono<{ Bindings: Cloudflare.Env }>();

expandRoute.post('/expand', async (c) => {
  let body: ExpandRequest;
  try {
    body = (await c.req.json()) as ExpandRequest;
  } catch {
    const err: ApiErrorResponse = {
      ok: false,
      error: 'Invalid JSON request body.',
      code: 'INVALID_JSON',
    };
    return c.json(err, 400);
  }

  const rawUrl = typeof body?.url === 'string' ? body.url : '';
  const initialCheck = validatePublicHttpUrl(rawUrl);
  if (!initialCheck.ok) {
    const err: ApiErrorResponse = {
      ok: false,
      error: initialCheck.error,
      code: 'INVALID_URL',
    };
    return c.json(err, 400);
  }

  const startUrl = initialCheck.url.toString();
  let currentUrl = startUrl;
  const hops: RedirectHop[] = [];

  for (let step = 0; step <= MAX_REDIRECT_HOPS; step++) {
    let res: Response;
    try {
      res = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent': 'TechWithIbrahimTools-LinkTracer/1.0',
          Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(6000),
      });
      await res.body?.cancel();
    } catch (error) {
      const isTimeout = error instanceof Error && error.name === 'TimeoutError';
      const err: ApiErrorResponse = {
        ok: false,
        error: isTimeout
          ? `Upstream request timed out tracing "${currentUrl}".`
          : `Failed to connect to "${currentUrl}".`,
        code: isTimeout ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_FETCH_FAILED',
      };
      return c.json(err, 502);
    }

    const isRedirect = res.status >= 300 && res.status < 400;
    const rawLocation = res.headers.get('location');

    if (!isRedirect || !rawLocation) {
      hops.push({ url: currentUrl, status: res.status });
      break;
    }

    let resolvedLocation: string;
    try {
      resolvedLocation = new URL(rawLocation, currentUrl).toString();
    } catch {
      const err: ApiErrorResponse = {
        ok: false,
        error: 'Upstream returned an invalid redirect Location header.',
        code: 'INVALID_REDIRECT_LOCATION',
      };
      return c.json(err, 502);
    }

    const hopCheck = validatePublicHttpUrl(resolvedLocation);
    if (!hopCheck.ok) {
      const err: ApiErrorResponse = {
        ok: false,
        error: `Redirect blocked by SSRF protection: ${hopCheck.error}`,
        code: 'SSRF_BLOCKED',
      };
      return c.json(err, 400);
    }

    const safeNextUrl = hopCheck.url.toString();
    hops.push({
      url: currentUrl,
      status: res.status,
      location: safeNextUrl,
    });

    currentUrl = safeNextUrl;

    if (step === MAX_REDIRECT_HOPS) {
      break;
    }
  }

  const finalUrl = hops.length > 0 ? (hops[hops.length - 1].location ?? hops[hops.length - 1].url) : startUrl;
  const payload: ExpandResponse = {
    ok: true,
    startUrl,
    finalUrl,
    hopCount: hops.length,
    hops,
  };

  return c.json(payload, 200);
});
