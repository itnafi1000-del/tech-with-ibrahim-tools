import { Hono } from 'hono';
import type { HealthResponse } from '../../src/types/api';

export const healthRoute = new Hono<{ Bindings: Cloudflare.Env }>();

healthRoute.get('/health', (c) => {
  const payload: HealthResponse = {
    ok: true,
    service: 'tech-with-ibrahim-tools',
    timestamp: new Date().toISOString(),
    bindings: {
      linksKv: Boolean(c.env?.LINKS_KV),
      browser: Boolean(c.env?.BROWSER),
    },
  };
  return c.json(payload, 200);
});
