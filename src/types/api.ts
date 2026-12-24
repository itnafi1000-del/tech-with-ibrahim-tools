import type { ExecutionMode, ToolSuiteId } from './tool';

export interface ApiErrorResponse {
  ok: false;
  error: string;
  code?: string;
}

export interface HealthResponse {
  ok: true;
  service: 'tech-with-ibrahim-tools';
  timestamp: string;
  bindings: {
    linksKv: boolean;
    browser: boolean;
  };
}

export interface WhoisResponse {
  ok: true;
  domain: string;
  handle: string | null;
  registrar: string | null;
  statuses: string[];
  nameservers: string[];
  events: {
    registered?: string;
    updated?: string;
    expires?: string;
  };
  dnssec: boolean;
  rawRdapUrl: string;
}

export interface CourierCheckRequest {
  phone: string;
  tokens?: {
    pathaoToken?: string;
    steadfastApiKey?: string;
    steadfastSecretKey?: string;
    redxToken?: string;
  };
}

export interface CourierBreakdown {
  name: 'Pathao' | 'Steadfast' | 'RedX';
  source: 'live' | 'demo' | 'error';
  total: number;
  delivered: number;
  cancelled: number;
  status: string;
}

export interface CourierCheckResponse {
  ok: true;
  phone: string;
  normalizedPhone: string;
  operator: 'Grameenphone' | 'Banglalink' | 'Robi' | 'Airtel' | 'Teletalk' | 'Unknown';
  mode: 'live' | 'partial' | 'demo';
  notice: string;
  summary: {
    totalParcels: number;
    delivered: number;
    cancelled: number;
    successRate: number;
    riskVerdict: 'low' | 'medium' | 'high' | 'unverified';
  };
  couriers: CourierBreakdown[];
}

export interface ShortenRequest {
  url: string;
}

export interface ShortenResponse {
  ok: true;
  code: string;
  shortUrl: string;
  targetUrl: string;
  mode: 'kv' | 'cache' | 'memory';
}

export interface ExpandRequest {
  url: string;
}

export interface RedirectHop {
  url: string;
  status: number;
  location?: string;
}

export interface ExpandResponse {
  ok: true;
  startUrl: string;
  finalUrl: string;
  hopCount: number;
  hops: RedirectHop[];
}

export interface ScreenshotRequest {
  url: string;
  width?: number;
  height?: number;
}

export type ScreenshotResponse =
  | {
      ok: true;
      mode: 'browser-render';
      url: string;
      finalUrl: string;
      width: number;
      height: number;
      imageDataUrl: string; // image/png data URL
    }
  | {
      ok: true;
      mode: 'metadata-preview';
      url: string;
      finalUrl: string;
      status: number;
      latencyMs: number;
      title: string;
      description: string;
      ogImage: string | null;
      favicon: string | null;
      previewSvgDataUrl: string; // image/svg+xml data URL
    };

export interface AssistantRequest {
  query: string;
  currentToolId?: string;
  shopMode?: boolean;
}

export interface AssistantRecommendation {
  id: string;
  title: string;
  slug: string;
  suite: ToolSuiteId;
  executionMode: ExecutionMode;
  score: number;
  reason: string;
}

export interface AssistantResponse {
  ok: true;
  mode: 'rule-based';
  reply: string;
  recommendations: AssistantRecommendation[];
}
