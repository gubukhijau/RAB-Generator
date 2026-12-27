import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';

const DEFAULT_CALLBACK_URL = 'https://rab.sapalewa.id/api/tripay/callback';
const DEFAULT_RETURN_URL = 'https://rab.sapalewa.id/app/langganan';

const createTxSchema = z.object({
  planId: z.string().min(1).max(128),
  planName: z.string().min(1).max(120),
  amount: z.number().int().positive().max(1_000_000_000),
  method: z.string().min(2).max(40).optional(),
  customerName: z.string().min(1).max(120),
  customerEmail: z.string().email().max(160),
  customerPhone: z.string().max(40).optional(),
  merchantRef: z.string().min(4).max(80).regex(/^[a-zA-Z0-9_-]+$/),
});

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<unknown> {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 1024 * 1024) throw new Error('Payload too large');
    chunks.push(buf);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

export default async function handler(req: IncomingMessage & { body?: unknown }, res: ServerResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const merchantCode = (process.env.TRIPAY_MERCHANT_CODE || '').trim();
  const apiKey = (process.env.TRIPAY_API_KEY || '').trim();
  const privateKey = (process.env.TRIPAY_PRIVATE_KEY || '').trim();
  const mode: 'sandbox' | 'production' =
    process.env.TRIPAY_MODE === 'sandbox' ? 'sandbox' : 'production';
  const callbackUrl = (process.env.TRIPAY_CALLBACK_URL || '').trim() || DEFAULT_CALLBACK_URL;
  const returnUrl = (process.env.TRIPAY_RETURN_URL || '').trim() || DEFAULT_RETURN_URL;
  const baseUrl =
    mode === 'production'
      ? 'https://tripay.co.id/api'
      : 'https://tripay.co.id/api-sandbox';

  if (!merchantCode || !apiKey || !privateKey) {
    sendJson(res, 503, {
      configured: false,
      error:
        'Tripay payment gateway is not configured on this server. Set TRIPAY_MERCHANT_CODE, TRIPAY_API_KEY, and TRIPAY_PRIVATE_KEY in Vercel Environment Variables.',
    });
    return;
  }

  let rawBody: unknown;
  try {
    rawBody = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'Invalid JSON body.' });
    return;
  }

  const parsed = createTxSchema.safeParse(rawBody);
  if (!parsed.success) {
    sendJson(res, 400, { error: 'Invalid transaction payload.', details: parsed.error.flatten() });
    return;
  }

  const data = parsed.data;
  let method = (data.method || '').trim();
  if (!method) {
    try {
      const chRes = await fetch(`${baseUrl}/merchant/payment-channel`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      const chJson = (await chRes.json()) as {
        success?: boolean;
        data?: { code?: string; active?: boolean }[];
      };
      const activeChannel = chJson.data?.find((c) => c.active !== false && c.code);
      if (activeChannel?.code) {
        method = activeChannel.code;
      }
    } catch {
      // Fall back to configured default channel below
    }
  }
  if (!method) {
    method = (process.env.TRIPAY_DEFAULT_METHOD || 'QRIS').trim();
  }

  const signature = crypto
    .createHmac('sha256', privateKey)
    .update(`${merchantCode}${data.merchantRef}${data.amount}`)
    .digest('hex');

  const body = {
    method,
    merchant_ref: data.merchantRef,
    amount: data.amount,
    customer_name: data.customerName,
    customer_email: data.customerEmail,
    customer_phone: data.customerPhone || '08000000000',
    order_items: [
      {
        sku: data.planId,
        name: `Langganan ${data.planName}`,
        price: data.amount,
        quantity: 1,
      },
    ],
    callback_url: callbackUrl,
    return_url: returnUrl,
    expired_time: Math.floor(Date.now() / 1000) + 24 * 60 * 60,
    signature,
  };

  try {
    const response = await fetch(`${baseUrl}/transaction/create`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const result = (await response.json()) as { success?: boolean; data?: Record<string, unknown>; message?: string };
    if (!response.ok || !result.success) {
      sendJson(res, response.status || 502, {
        error: result.message || 'Tripay rejected transaction creation.',
      });
      return;
    }
    sendJson(res, 201, {
      success: true,
      mode,
      data: result.data,
    });
  } catch (err) {
    console.error('Tripay create transaction error:', err);
    sendJson(res, 502, { error: 'Failed to communicate with Tripay API.' });
  }
}
