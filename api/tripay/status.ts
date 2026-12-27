import type { IncomingMessage, ServerResponse } from 'node:http';

const DEFAULT_CALLBACK_URL = 'https://rab.sapalewa.id/api/tripay/callback';
const DEFAULT_RETURN_URL = 'https://rab.sapalewa.id/app/langganan';

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

export default function handler(_req: IncomingMessage, res: ServerResponse) {
  const merchantCode = (process.env.TRIPAY_MERCHANT_CODE || '').trim();
  const apiKey = (process.env.TRIPAY_API_KEY || '').trim();
  const privateKey = (process.env.TRIPAY_PRIVATE_KEY || '').trim();
  const mode: 'sandbox' | 'production' =
    process.env.TRIPAY_MODE === 'production' ? 'production' : 'sandbox';
  const callbackUrl = (process.env.TRIPAY_CALLBACK_URL || '').trim() || DEFAULT_CALLBACK_URL;
  const returnUrl = (process.env.TRIPAY_RETURN_URL || '').trim() || DEFAULT_RETURN_URL;

  sendJson(res, 200, {
    configured: Boolean(merchantCode && apiKey && privateKey),
    mode,
    merchantCodeConfigured: Boolean(merchantCode),
    apiKeyConfigured: Boolean(apiKey),
    privateKeyConfigured: Boolean(privateKey),
    callbackUrl,
    returnUrl,
    envKeysRequired: [
      'TRIPAY_MERCHANT_CODE',
      'TRIPAY_API_KEY',
      'TRIPAY_PRIVATE_KEY',
      'TRIPAY_MODE',
      'TRIPAY_CALLBACK_URL',
      'TRIPAY_RETURN_URL',
    ],
  });
}
