import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export const config = {
  api: {
    bodyParser: false,
  },
};

const MAX_BODY_BYTES = 1024 * 1024; // 1 MB
const DEFAULT_CALLBACK_URL = 'https://rab.sapalewa.id/api/tripay/callback';

type VercelRequest = IncomingMessage & {
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
};

type VercelResponse = ServerResponse & {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
};

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  if (typeof (res as VercelResponse).status === 'function') {
    (res as VercelResponse).status(statusCode).json(payload);
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

function getHeader(headers: Record<string, string | string[] | undefined>, key: string): string {
  const val = headers[key.toLowerCase()];
  if (Array.isArray(val)) return String(val[0] || '');
  return String(val || '');
}

function safeCompareSignature(expected: string, received: string): boolean {
  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(received, 'utf8');
  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

async function readRawBody(req: VercelRequest): Promise<string> {
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');

  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) {
      throw new Error('Payload too large');
    }
    chunks.push(buf);
  }

  if (chunks.length === 0 && req.body && typeof req.body === 'object') {
    return JSON.stringify(req.body);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      endpoint: DEFAULT_CALLBACK_URL,
      method: 'POST',
      configured: Boolean((process.env.TRIPAY_PRIVATE_KEY || '').trim()),
    });
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, GET');
    sendJson(res, 405, { success: false, message: 'Method not allowed.' });
    return;
  }

  const privateKey = (process.env.TRIPAY_PRIVATE_KEY || '').trim();
  if (!privateKey) {
    sendJson(res, 503, {
      success: false,
      message: 'Tripay callback handler is not configured. Set TRIPAY_PRIVATE_KEY in Vercel Environment Variables.',
    });
    return;
  }

  const callbackEvent = getHeader(req.headers, 'x-callback-event');
  const receivedSignature = getHeader(req.headers, 'x-callback-signature');

  if (callbackEvent !== 'payment_status') {
    sendJson(res, 400, { success: false, message: 'Unsupported callback event.' });
    return;
  }

  let rawBody = '';
  try {
    rawBody = await readRawBody(req);
  } catch (err) {
    const tooLarge = err instanceof Error && err.message === 'Payload too large';
    sendJson(res, tooLarge ? 413 : 400, {
      success: false,
      message: tooLarge ? 'Payload exceeds maximum size.' : 'Failed to read request body.',
    });
    return;
  }

  const expectedSignature = crypto
    .createHmac('sha256', privateKey)
    .update(rawBody)
    .digest('hex');

  if (!receivedSignature || !safeCompareSignature(expectedSignature, receivedSignature)) {
    sendJson(res, 403, { success: false, message: 'Invalid callback signature.' });
    return;
  }

  let payload: {
    reference?: string;
    merchant_ref?: string;
    status?: string;
    total_amount?: number;
    amount_received?: number;
    payment_method_code?: string;
  };
  try {
    payload = JSON.parse(rawBody || '{}');
  } catch {
    sendJson(res, 400, { success: false, message: 'Invalid JSON payload.' });
    return;
  }

  if (!payload.reference || !payload.merchant_ref || !payload.status) {
    sendJson(res, 400, { success: false, message: 'Missing required callback fields.' });
    return;
  }

  const allowedStatuses = new Set(['PAID', 'EXPIRED', 'FAILED', 'REFUND', 'UNPAID']);
  const normalizedStatus = String(payload.status).toUpperCase();
  if (!allowedStatuses.has(normalizedStatus)) {
    sendJson(res, 400, { success: false, message: 'Invalid payment status value.' });
    return;
  }

  // Note: To persist status updates automatically into Firestore from Vercel,
  // configure server-side database credentials (e.g., Firebase Admin service account).
  sendJson(res, 200, {
    success: true,
    verified: true,
    reference: String(payload.reference),
    merchantRef: String(payload.merchant_ref),
    status: normalizedStatus,
    persisted: false,
  });
}
