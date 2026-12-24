export type UrlValidationResult =
  | { ok: true; url: URL }
  | { ok: false; error: string };

const BLOCKED_EXACT_HOSTS = new Set([
  'localhost',
  'localhost.localdomain',
  'local',
  'internal',
  'home.arpa',
  'metadata',
  'metadata.google.internal',
  'metadata.goog',
]);

const BLOCKED_HOST_SUFFIXES = [
  '.localhost',
  '.localdomain',
  '.local',
  '.internal',
  '.home.arpa',
];

function parseIpv4Octets(host: string): [number, number, number, number] | null {
  const parts = host.split('.');
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    nums.push(n);
  }
  return [nums[0], nums[1], nums[2], nums[3]];
}

function isBlockedIpv4(octets: [number, number, number, number]): boolean {
  const [a, b, c] = octets;

  // 0.0.0.0/8 (Current network)
  if (a === 0) return true;
  // 10.0.0.0/8 (Private)
  if (a === 10) return true;
  // 100.64.0.0/10 (Carrier-grade NAT / Shared Address Space)
  if (a === 100 && b >= 64 && b <= 127) return true;
  // 127.0.0.0/8 (Loopback)
  if (a === 127) return true;
  // 169.254.0.0/16 (Link-local / Cloud Metadata)
  if (a === 169 && b === 254) return true;
  // 172.16.0.0/12 (Private)
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.0.0.0/24 (IETF Protocol Assignments)
  if (a === 192 && b === 0 && c === 0) return true;
  // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 0 && c === 2) return true;
  // 192.168.0.0/16 (Private)
  if (a === 192 && b === 168) return true;
  // 198.18.0.0/15 (Benchmarking)
  if (a === 198 && (b === 18 || b === 19)) return true;
  // 224.0.0.0/4 (Multicast) and 240.0.0.0/4 (Reserved / Broadcast)
  if (a >= 224) return true;

  return false;
}

function parseIpv6Groups(rawHost: string): number[] | null {
  // Remove zone index if somehow present (e.g. fe80::1%eth0)
  const zoneIdx = rawHost.indexOf('%');
  const host = zoneIdx >= 0 ? rawHost.slice(0, zoneIdx) : rawHost;
  if (!host.includes(':')) return null;

  const doubleColonParts = host.split('::');
  if (doubleColonParts.length > 2) return null;

  const parseSegmentList = (seg: string): number[] | null => {
    if (seg === '') return [];
    const tokens = seg.split(':');
    const out: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.includes('.')) {
        // Embedded IPv4 only valid at the very end
        if (i !== tokens.length - 1) return null;
        const ipv4 = parseIpv4Octets(tok);
        if (!ipv4) return null;
        out.push((ipv4[0] << 8) | ipv4[1], (ipv4[2] << 8) | ipv4[3]);
      } else {
        if (!/^[0-9a-f]{1,4}$/i.test(tok)) return null;
        out.push(Number.parseInt(tok, 16));
      }
    }
    return out;
  };

  if (doubleColonParts.length === 1) {
    const groups = parseSegmentList(doubleColonParts[0]);
    if (!groups || groups.length !== 8) return null;
    return groups;
  }

  const left = parseSegmentList(doubleColonParts[0]);
  const right = parseSegmentList(doubleColonParts[1]);
  if (!left || !right) return null;
  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;
  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

function groupsToIpv4(hi: number, lo: number): [number, number, number, number] {
  return [(hi >> 8) & 0xff, hi & 0xff, (lo >> 8) & 0xff, lo & 0xff];
}

function isBlockedIpv6(groups: number[]): boolean {
  const [g0, g1, g2, g3, g4, g5, g6, g7] = groups;

  // :: (unspecified)
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0 && g6 === 0 && g7 === 0) {
    return true;
  }
  // ::1 (loopback)
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0 && g6 === 0 && g7 === 1) {
    return true;
  }
  // fc00::/7 (Unique Local Address)
  if ((g0 & 0xfe00) === 0xfc00) {
    return true;
  }
  // fe80::/10 (Link-local)
  if ((g0 & 0xffc0) === 0xfe80) {
    return true;
  }
  // ff00::/8 (Multicast)
  if ((g0 & 0xff00) === 0xff00) {
    return true;
  }
  // fec0::/10 (Deprecated site-local)
  if ((g0 & 0xffc0) === 0xfec0) {
    return true;
  }
  // ::ffff:0:0/96 (IPv4-mapped IPv6, including WHATWG hex-normalized ::ffff:7f00:1)
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff) {
    return isBlockedIpv4(groupsToIpv4(g6, g7));
  }
  // ::/96 (IPv4-compatible IPv6)
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
    return isBlockedIpv4(groupsToIpv4(g6, g7));
  }
  // 2002::/16 (6to4 embedding IPv4 in groups 1..2)
  if (g0 === 0x2002) {
    return isBlockedIpv4(groupsToIpv4(g1, g2));
  }
  // 64:ff9b::/96 (Well-Known NAT64) & 64:ff9b:1::/48 (RFC 8215 Local-Use NAT64)
  if (g0 === 0x0064 && g1 === 0xff9b) {
    if (g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
      return isBlockedIpv4(groupsToIpv4(g6, g7));
    }
    if (g2 === 0x0001) {
      return true;
    }
  }

  return false;
}

export function validatePublicHttpUrl(rawUrl: string): UrlValidationResult {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'URL is required.' };
  }
  if (trimmed.length > 2048) {
    return { ok: false, error: 'URL exceeds maximum length of 2048 characters.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Invalid URL format. Include http:// or https://.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// URLs are allowed.' };
  }

  if (parsed.username !== '' || parsed.password !== '') {
    return { ok: false, error: 'Embedded credentials in URLs are not allowed.' };
  }

  // Strip surrounding brackets for IPv6 and trailing DNS dot
  const cleanHost = parsed.hostname
    .replace(/^\[/, '')
    .replace(/\]$/, '')
    .replace(/\.+$/, '')
    .toLowerCase();

  if (!cleanHost) {
    return { ok: false, error: 'URL hostname is missing.' };
  }

  if (BLOCKED_EXACT_HOSTS.has(cleanHost)) {
    return { ok: false, error: `Blocked private or internal hostname: ${cleanHost}` };
  }

  for (const suffix of BLOCKED_HOST_SUFFIXES) {
    if (cleanHost.endsWith(suffix)) {
      return { ok: false, error: `Blocked private or internal hostname: ${cleanHost}` };
    }
  }

  const ipv4 = parseIpv4Octets(cleanHost);
  if (ipv4) {
    if (isBlockedIpv4(ipv4)) {
      return { ok: false, error: 'Target IPv4 address is in a private, loopback, or reserved range.' };
    }
    return { ok: true, url: parsed };
  }

  if (cleanHost.includes(':')) {
    const ipv6 = parseIpv6Groups(cleanHost);
    if (!ipv6) {
      return { ok: false, error: 'Malformed IPv6 hostname.' };
    }
    if (isBlockedIpv6(ipv6)) {
      return { ok: false, error: 'Target IPv6 address is in a private, loopback, or reserved range.' };
    }
    return { ok: true, url: parsed };
  }

  // Require at least one dot for public DNS hostnames (prevents single-label intranet hostnames)
  if (!cleanHost.includes('.')) {
    return { ok: false, error: 'Single-label internal hostnames are not allowed.' };
  }

  return { ok: true, url: parsed };
}
