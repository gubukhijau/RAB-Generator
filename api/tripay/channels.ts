import type { IncomingMessage, ServerResponse } from 'node:http';

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

export default async function handler(_req: IncomingMessage, res: ServerResponse) {
  const merchantCode = (process.env.TRIPAY_MERCHANT_CODE || '').trim();
  const apiKey = (process.env.TRIPAY_API_KEY || '').trim();
  const privateKey = (process.env.TRIPAY_PRIVATE_KEY || '').trim();
  const mode: 'sandbox' | 'production' =
    process.env.TRIPAY_MODE === 'production' ? 'production' : 'sandbox';
  const baseUrl =
    mode === 'production'
      ? 'https://tripay.co.id/api'
      : 'https://tripay.co.id/api-sandbox';

  if (!merchantCode || !apiKey || !privateKey) {
    sendJson(res, 200, {
      configured: false,
      mode,
      channels: [],
      message: 'Tripay credentials are not configured on the server.',
    });
    return;
  }

  try {
    const response = await fetch(`${baseUrl}/merchant/payment-channel`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const payload = (await response.json()) as { success?: boolean; data?: unknown[]; message?: string };
    if (!response.ok || !payload.success) {
      sendJson(res, response.status || 502, {
        configured: true,
        mode,
        channels: [],
        error: payload.message || 'Failed to retrieve payment channels from Tripay.',
      });
      return;
    }
    sendJson(res, 200, { configured: true, mode, channels: payload.data || [] });
  } catch (err) {
    console.error('Tripay channels error:', err);
    sendJson(res, 502, {
      configured: true,
      error: 'Unable to reach Tripay payment gateway.',
    });
  }
}
