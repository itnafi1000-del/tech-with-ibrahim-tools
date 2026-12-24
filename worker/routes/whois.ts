import { Hono } from 'hono';
import type { ApiErrorResponse, WhoisResponse } from '../../src/types/api';

const DOMAIN_REGEX = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

interface RdapEvent {
  eventAction?: string;
  eventDate?: string;
}

interface RdapNameserver {
  ldhName?: string;
}

interface RdapEntity {
  handle?: string;
  roles?: string[];
  vcardArray?: unknown[];
  entities?: RdapEntity[];
}

interface RdapDomainPayload {
  ldhName?: string;
  handle?: string;
  status?: string[];
  nameservers?: RdapNameserver[];
  events?: RdapEvent[];
  entities?: RdapEntity[];
  secureDNS?: {
    delegationSigned?: boolean;
  };
}

function normalizeDomainInput(raw: string): string {
  let cleaned = raw.trim().toLowerCase();
  if (!cleaned) return '';

  // Strip optional URL scheme and path if user pasted a full URL
  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const parsed = new URL(cleaned);
      cleaned = parsed.hostname.toLowerCase();
    } catch {
      cleaned = cleaned.replace(/^https?:\/\//i, '').split('/')[0] ?? '';
    }
  } else if (cleaned.includes('/')) {
    cleaned = cleaned.split('/')[0] ?? '';
  }

  // Strip port and trailing dots
  cleaned = cleaned.replace(/:\d+$/, '').replace(/\.+$/, '');
  return cleaned;
}

function extractVcardFn(vcardArray: unknown[] | undefined): string | null {
  if (!Array.isArray(vcardArray) || vcardArray.length < 2) return null;
  const props = vcardArray[1];
  if (!Array.isArray(props)) return null;
  for (const item of props) {
    if (Array.isArray(item) && item[0] === 'fn' && typeof item[3] === 'string' && item[3].trim()) {
      return item[3].trim();
    }
  }
  return null;
}

function extractRegistrar(entities: RdapEntity[] | undefined): string | null {
  if (!Array.isArray(entities)) return null;
  for (const entity of entities) {
    const roles = Array.isArray(entity.roles) ? entity.roles : [];
    if (roles.includes('registrar')) {
      const fn = extractVcardFn(entity.vcardArray);
      if (fn) return fn;
      if (typeof entity.handle === 'string' && entity.handle.trim()) {
        return entity.handle.trim();
      }
    }
    if (Array.isArray(entity.entities)) {
      const nested = extractRegistrar(entity.entities);
      if (nested) return nested;
    }
  }
  return null;
}

export const whoisRoute = new Hono<{ Bindings: Cloudflare.Env }>();

whoisRoute.get('/whois', async (c) => {
  const rawDomain = c.req.query('domain') ?? '';
  const domain = normalizeDomainInput(rawDomain);

  if (!domain || !DOMAIN_REGEX.test(domain)) {
    const err: ApiErrorResponse = {
      ok: false,
      error: 'Please enter a valid public domain name (e.g., example.com).',
      code: 'INVALID_DOMAIN',
    };
    return c.json(err, 400);
  }

  const rdapUrl = `https://rdap.org/domain/${encodeURIComponent(domain)}`;

  try {
    const upstream = await fetch(rdapUrl, {
      headers: {
        Accept: 'application/rdap+json, application/json',
        'User-Agent': 'TechWithIbrahimTools/1.0 (+https://techwithibrahim.tools)',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (upstream.status === 404) {
      const err: ApiErrorResponse = {
        ok: false,
        error: `No RDAP registration record found for "${domain}".`,
        code: 'NOT_FOUND',
      };
      return c.json(err, 404);
    }

    if (!upstream.ok) {
      const err: ApiErrorResponse = {
        ok: false,
        error: `RDAP registry returned HTTP ${upstream.status} for "${domain}".`,
        code: 'RDAP_UPSTREAM_ERROR',
      };
      return c.json(err, 502);
    }

    const data = (await upstream.json()) as RdapDomainPayload;
    const events: WhoisResponse['events'] = {};

    if (Array.isArray(data.events)) {
      for (const ev of data.events) {
        if (!ev.eventDate) continue;
        const action = (ev.eventAction ?? '').toLowerCase();
        if (action === 'registration') {
          events.registered = ev.eventDate;
        } else if (action === 'last changed' || action === 'last update of rdap database') {
          if (!events.updated || action === 'last changed') {
            events.updated = ev.eventDate;
          }
        } else if (action === 'expiration') {
          events.expires = ev.eventDate;
        }
      }
    }

    const nameservers = Array.isArray(data.nameservers)
      ? data.nameservers
          .map((ns) => (typeof ns.ldhName === 'string' ? ns.ldhName.toLowerCase() : ''))
          .filter(Boolean)
      : [];

    const statuses = Array.isArray(data.status)
      ? data.status.filter((s): s is string => typeof s === 'string' && s.length > 0)
      : [];

    const payload: WhoisResponse = {
      ok: true,
      domain: typeof data.ldhName === 'string' ? data.ldhName.toLowerCase() : domain,
      handle: typeof data.handle === 'string' ? data.handle : null,
      registrar: extractRegistrar(data.entities),
      statuses,
      nameservers,
      events,
      dnssec: Boolean(data.secureDNS?.delegationSigned),
      rawRdapUrl: rdapUrl,
    };

    return c.json(payload, 200);
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === 'TimeoutError';
    const err: ApiErrorResponse = {
      ok: false,
      error: isTimeout
        ? 'RDAP lookup timed out after 8 seconds.'
        : 'Unable to reach RDAP registry right now.',
      code: isTimeout ? 'RDAP_TIMEOUT' : 'RDAP_FETCH_FAILED',
    };
    return c.json(err, 502);
  }
});
