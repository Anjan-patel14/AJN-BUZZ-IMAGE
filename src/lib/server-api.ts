import crypto from 'node:crypto';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateLimitBucket>();
const MAX_RATE_BUCKETS = 2000;

export interface FeedbackRecord {
  id: string;
  toolId: string;
  category: 'bug' | 'output-quality' | 'mobile-touch' | 'feature';
  details: string;
  hasEmail: boolean;
  viewport: string;
  receivedAt: string;
}

const feedbackLog: FeedbackRecord[] = [];
const MAX_FEEDBACK_RECORDS = 200;

export function makeRequestId(): string {
  return crypto.randomBytes(6).toString('hex');
}

export function apiJson<T>(
  data: T,
  options?: { status?: number; cacheControl?: string; requestId?: string }
): Response {
  const requestId = options?.requestId || makeRequestId();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'X-Request-Id': requestId,
    'Cache-Control': options?.cacheControl || 'no-store',
  };
  return new Response(JSON.stringify(data), {
    status: options?.status ?? 200,
    headers,
  });
}

export function apiError(message: string, status = 400, requestId?: string): Response {
  const id = requestId || makeRequestId();
  return apiJson(
    {
      ok: false,
      error: message,
      requestId: id,
    },
    { status, cacheControl: 'no-store', requestId: id }
  );
}

export function getClientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp.slice(0, 64);
  return 'local-client';
}

export function checkRateLimit(
  namespace: string,
  clientKey: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const key = `${namespace}:${clientKey}`;

  if (rateBuckets.size >= MAX_RATE_BUCKETS) {
    for (const [entryKey, bucket] of rateBuckets) {
      if (bucket.resetAt <= now) {
        rateBuckets.delete(entryKey);
      }
    }
    if (rateBuckets.size >= MAX_RATE_BUCKETS) {
      const oldestKey = rateBuckets.keys().next().value;
      if (oldestKey) rateBuckets.delete(oldestKey);
    }
  }

  const current = rateBuckets.get(key);
  if (!current || current.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  if (current.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - current.count),
    retryAfterSeconds: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
  };
}

export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function recordFeedback(entry: FeedbackRecord): void {
  feedbackLog.unshift(entry);
  if (feedbackLog.length > MAX_FEEDBACK_RECORDS) {
    feedbackLog.length = MAX_FEEDBACK_RECORDS;
  }
}

export function getFeedbackCount(): number {
  return feedbackLog.length;
}
