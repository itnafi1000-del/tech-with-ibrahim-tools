import { Hono } from 'hono';
import type {
  ApiErrorResponse,
  CourierBreakdown,
  CourierCheckRequest,
  CourierCheckResponse,
} from '../../src/types/api';

const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

function normalizeBdPhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-().+]/g, '');
  let normalized = digits;
  if (normalized.startsWith('880') && normalized.length === 13) {
    normalized = '0' + normalized.slice(3);
  } else if (normalized.startsWith('88') && normalized.length === 13) {
    normalized = normalized.slice(2);
  } else if (!normalized.startsWith('0') && normalized.length === 10 && normalized.startsWith('1')) {
    normalized = '0' + normalized;
  }

  if (!BD_PHONE_REGEX.test(normalized)) {
    return null;
  }
  return normalized;
}

function detectBdOperator(
  phone: string,
): CourierCheckResponse['operator'] {
  const prefix = phone.slice(0, 3);
  switch (prefix) {
    case '017':
    case '013':
      return 'Grameenphone';
    case '019':
    case '014':
      return 'Banglalink';
    case '018':
      return 'Robi';
    case '016':
      return 'Airtel';
    case '015':
      return 'Teletalk';
    default:
      return 'Unknown';
  }
}

function toSafeCount(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
    return Math.floor(val);
  }
  if (typeof val === 'string') {
    const parsed = Number.parseInt(val, 10);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return 0;
}

async function queryPathao(phone: string, token?: string): Promise<CourierBreakdown> {
  if (!token || !token.trim()) {
    return {
      name: 'Pathao',
      source: 'demo',
      total: 0,
      delivered: 0,
      cancelled: 0,
      status: 'Demo mode — add Pathao token in Shop Settings for live lookup',
    };
  }

  try {
    const res = await fetch('https://merchant.pathao.com/api/v1/user/success', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token.trim()}`,
      },
      body: JSON.stringify({ phone }),
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) {
      return {
        name: 'Pathao',
        source: 'error',
        total: 0,
        delivered: 0,
        cancelled: 0,
        status: `Pathao API returned HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      data?: {
        customer?: {
          total_delivery?: unknown;
          successful_delivery?: unknown;
        };
      };
    };

    const total = toSafeCount(data.data?.customer?.total_delivery);
    const delivered = toSafeCount(data.data?.customer?.successful_delivery);
    const cancelled = Math.max(0, total - delivered);

    return {
      name: 'Pathao',
      source: 'live',
      total,
      delivered,
      cancelled,
      status: total > 0 ? 'Live merchant check completed' : 'No parcel history found',
    };
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === 'TimeoutError';
    return {
      name: 'Pathao',
      source: 'error',
      total: 0,
      delivered: 0,
      cancelled: 0,
      status: isTimeout ? 'Request timed out (6s)' : 'Connection error contacting Pathao API',
    };
  }
}

async function querySteadfast(
  phone: string,
  apiKey?: string,
  secretKey?: string,
): Promise<CourierBreakdown> {
  if (!apiKey?.trim() || !secretKey?.trim()) {
    return {
      name: 'Steadfast',
      source: 'demo',
      total: 0,
      delivered: 0,
      cancelled: 0,
      status: 'Demo mode — add Steadfast API & Secret keys in Shop Settings for live lookup',
    };
  }

  try {
    const res = await fetch(
      `https://portal.packzy.com/api/v1/fraud_check/${encodeURIComponent(phone)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'Api-Key': apiKey.trim(),
          'Secret-Key': secretKey.trim(),
        },
        signal: AbortSignal.timeout(6000),
      },
    );

    if (!res.ok) {
      return {
        name: 'Steadfast',
        source: 'error',
        total: 0,
        delivered: 0,
        cancelled: 0,
        status: `Steadfast API returned HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      total_parcels?: unknown;
      total_delivered?: unknown;
      total_cancel?: unknown;
      total_cancelled?: unknown;
    };

    const delivered = toSafeCount(data.total_delivered);
    const cancelled = toSafeCount(data.total_cancel ?? data.total_cancelled);
    const total = Math.max(toSafeCount(data.total_parcels), delivered + cancelled);

    return {
      name: 'Steadfast',
      source: 'live',
      total,
      delivered,
      cancelled,
      status: total > 0 ? 'Live merchant check completed' : 'No parcel history found',
    };
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === 'TimeoutError';
    return {
      name: 'Steadfast',
      source: 'error',
      total: 0,
      delivered: 0,
      cancelled: 0,
      status: isTimeout ? 'Request timed out (6s)' : 'Connection error contacting Steadfast API',
    };
  }
}

async function queryRedx(phone: string, token?: string): Promise<CourierBreakdown> {
  if (!token || !token.trim()) {
    return {
      name: 'RedX',
      source: 'demo',
      total: 0,
      delivered: 0,
      cancelled: 0,
      status: 'Demo mode — add RedX token in Shop Settings for live lookup',
    };
  }

  try {
    const res = await fetch(
      `https://redx.com.bd/api/redx_se/admin/parcel/customer-success-return-rate?phoneNumber=88${encodeURIComponent(phone)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'API-ACCESS-TOKEN': `Bearer ${token.trim()}`,
          Authorization: `Bearer ${token.trim()}`,
        },
        signal: AbortSignal.timeout(6000),
      },
    );

    if (!res.ok) {
      return {
        name: 'RedX',
        source: 'error',
        total: 0,
        delivered: 0,
        cancelled: 0,
        status: `RedX API returned HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      data?: {
        totalParcels?: unknown;
        deliveredParcels?: unknown;
        returnParcels?: unknown;
      };
    };

    const delivered = toSafeCount(data.data?.deliveredParcels);
    const cancelled = toSafeCount(data.data?.returnParcels);
    const total = Math.max(toSafeCount(data.data?.totalParcels), delivered + cancelled);

    return {
      name: 'RedX',
      source: 'live',
      total,
      delivered,
      cancelled,
      status: total > 0 ? 'Live merchant check completed' : 'No parcel history found',
    };
  } catch (error) {
    const isTimeout = error instanceof Error && error.name === 'TimeoutError';
    return {
      name: 'RedX',
      source: 'error',
      total: 0,
      delivered: 0,
      cancelled: 0,
      status: isTimeout ? 'Request timed out (6s)' : 'Connection error contacting RedX API',
    };
  }
}

export const courierRoute = new Hono<{ Bindings: Cloudflare.Env }>();

courierRoute.post('/courier-check', async (c) => {
  let body: CourierCheckRequest;
  try {
    body = (await c.req.json()) as CourierCheckRequest;
  } catch {
    const err: ApiErrorResponse = {
      ok: false,
      error: 'Invalid JSON request body.',
      code: 'INVALID_JSON',
    };
    return c.json(err, 400);
  }

  const rawPhone = typeof body?.phone === 'string' ? body.phone.trim() : '';
  const normalizedPhone = normalizeBdPhone(rawPhone);

  if (!normalizedPhone) {
    const err: ApiErrorResponse = {
      ok: false,
      error: 'Please enter a valid 11-digit Bangladesh mobile number (e.g., 017XXXXXXXX).',
      code: 'INVALID_BD_PHONE',
    };
    return c.json(err, 400);
  }

  const tokens = body.tokens ?? {};
  const couriers = await Promise.all([
    queryPathao(normalizedPhone, tokens.pathaoToken),
    querySteadfast(normalizedPhone, tokens.steadfastApiKey, tokens.steadfastSecretKey),
    queryRedx(normalizedPhone, tokens.redxToken),
  ]);

  const liveCount = couriers.filter((item) => item.source === 'live').length;
  const demoCount = couriers.filter((item) => item.source === 'demo').length;
  const mode: CourierCheckResponse['mode'] =
    liveCount === couriers.length ? 'live' : liveCount > 0 ? 'partial' : 'demo';

  const totalParcels = couriers.reduce((acc, item) => acc + item.total, 0);
  const delivered = couriers.reduce((acc, item) => acc + item.delivered, 0);
  const cancelled = couriers.reduce((acc, item) => acc + item.cancelled, 0);
  const successRate = totalParcels > 0 ? Math.round((delivered / totalParcels) * 100) : 0;

  let riskVerdict: CourierCheckResponse['summary']['riskVerdict'] = 'unverified';
  if (liveCount > 0 && totalParcels > 0) {
    if (successRate >= 80) riskVerdict = 'low';
    else if (successRate >= 55) riskVerdict = 'medium';
    else riskVerdict = 'high';
  }

  const notice =
    mode === 'demo'
      ? 'Demo breakdown: mobile number & operator verified locally. Configure your Pathao, Steadfast, or RedX merchant API tokens in Shop Settings for live parcel delivery records.'
      : demoCount > 0
        ? `Partial live lookup (${liveCount}/3 couriers active). Add remaining courier tokens in Shop Settings for full cross-courier coverage.`
        : 'Live merchant courier query completed across Pathao, Steadfast, and RedX.';

  const payload: CourierCheckResponse = {
    ok: true,
    phone: rawPhone,
    normalizedPhone,
    operator: detectBdOperator(normalizedPhone),
    mode,
    notice,
    summary: {
      totalParcels,
      delivered,
      cancelled,
      successRate,
      riskVerdict,
    },
    couriers,
  };

  return c.json(payload, 200);
});
