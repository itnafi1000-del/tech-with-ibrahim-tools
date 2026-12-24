import { Hono } from 'hono';
import type { ApiErrorResponse } from '../src/types/api';
import { logRequest } from './lib/logger';
import { assistantRoute } from './routes/assistant';
import { courierRoute } from './routes/courier';
import { expandRoute } from './routes/expand';
import { healthRoute } from './routes/health';
import { screenshotRoute } from './routes/screenshot';
import { shortenerRoute } from './routes/shortener';
import { whoisRoute } from './routes/whois';
import { ytThumbRoute } from './routes/ytThumb';

const app = new Hono<{ Bindings: Cloudflare.Env }>();

app.use('*', async (c, next) => {
  const startedAt = Date.now();
  const requestId = c.req.header('cf-ray') ?? crypto.randomUUID();
  c.header('X-Request-Id', requestId);

  await next();

  const status = c.res.status;
  const durationMs = Math.max(0, Date.now() - startedAt);
  const path = new URL(c.req.url).pathname;

  logRequest({
    level: status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info',
    requestId,
    method: c.req.method,
    path,
    status,
    durationMs,
  });
});

app.onError((error, c) => {
  const requestId = c.req.header('cf-ray') ?? crypto.randomUUID();
  const path = new URL(c.req.url).pathname;

  logRequest({
    level: 'error',
    requestId,
    method: c.req.method,
    path,
    status: 500,
    durationMs: 0,
    message: 'Unhandled worker exception',
    error: error instanceof Error ? error.message : 'Unknown error',
  });

  const payload: ApiErrorResponse = {
    ok: false,
    error: 'Internal server error.',
    code: 'INTERNAL_ERROR',
  };
  return c.json(payload, 500);
});

app.route('/api', healthRoute);
app.route('/api', whoisRoute);
app.route('/api', courierRoute);
app.route('/api', expandRoute);
app.route('/api', screenshotRoute);
app.route('/api', ytThumbRoute);
app.route('/api', assistantRoute);
app.route('/', shortenerRoute);

app.all('/api/*', (c) => {
  const payload: ApiErrorResponse = {
    ok: false,
    error: `API endpoint not found: ${c.req.method} ${new URL(c.req.url).pathname}`,
    code: 'NOT_FOUND',
  };
  return c.json(payload, 404);
});

export default app;
