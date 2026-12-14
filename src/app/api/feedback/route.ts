import { TOOL_MAP, type ToolId } from '@/lib/image-tools';
import {
  apiError,
  apiJson,
  checkRateLimit,
  getClientKey,
  makeRequestId,
  recordFeedback,
  sanitizeText,
} from '@/lib/server-api';

const ALLOWED_CATEGORIES = new Set(['bug', 'output-quality', 'mobile-touch', 'feature'] as const);
type FeedbackCategory = 'bug' | 'output-quality' | 'mobile-touch' | 'feature';
const MAX_BODY_BYTES = 4096;

export async function POST(request: Request) {
  const requestId = makeRequestId();

  const rate = checkRateLimit('feedback', getClientKey(request), 10, 15 * 60 * 1000);
  if (!rate.allowed) {
    return apiError(
      `Too many feedback submissions. Please try again in ${rate.retryAfterSeconds} seconds.`,
      429,
      requestId
    );
  }

  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return apiError('Content-Type must be application/json.', 415, requestId);
  }

  const contentLength = Number(request.headers.get('content-length') || '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return apiError('Feedback payload is too large.', 413, requestId);
  }

  let rawText = '';
  try {
    rawText = await request.text();
  } catch {
    return apiError('Unable to read request body.', 400, requestId);
  }

  if (rawText.length > MAX_BODY_BYTES) {
    return apiError('Feedback payload exceeds the 4 KB limit.', 413, requestId);
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return apiError('Expected a JSON object payload.', 400, requestId);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return apiError('Invalid JSON payload.', 400, requestId);
  }

  const categoryRaw = sanitizeText(body.category, 32) as FeedbackCategory;
  if (!ALLOWED_CATEGORIES.has(categoryRaw)) {
    return apiError('Invalid feedback category.', 400, requestId);
  }

  const toolIdRaw = sanitizeText(body.toolId, 64) || 'workspace';
  const validToolId = toolIdRaw === 'workspace' || TOOL_MAP.has(toolIdRaw as ToolId) ? toolIdRaw : 'workspace';

  const details = sanitizeText(body.details, 1500);
  if (details.length < 10) {
    return apiError('Please describe the issue or suggestion in at least 10 characters.', 400, requestId);
  }

  const email = sanitizeText(body.email, 160);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return apiError('Please enter a valid email address or leave it blank.', 400, requestId);
  }

  const viewport = sanitizeText(body.viewport, 32) || 'unknown';
  const id = `fb-${requestId}`;
  const receivedAt = new Date().toISOString();

  recordFeedback({
    id,
    toolId: validToolId,
    category: categoryRaw,
    details,
    hasEmail: Boolean(email),
    viewport,
    receivedAt,
  });

  return apiJson(
    {
      ok: true,
      id,
      toolId: validToolId,
      category: categoryRaw,
      receivedAt,
    },
    { status: 201, cacheControl: 'no-store', requestId }
  );
}
