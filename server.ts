import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

const geminiApiKey = process.env.GEMINI_API_KEY;
const ai = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const processedTripayEvents = new Set<string>();

function getTripayConfig() {
  const merchantCode = (process.env.TRIPAY_MERCHANT_CODE || '').trim();
  const apiKey = (process.env.TRIPAY_API_KEY || '').trim();
  const privateKey = (process.env.TRIPAY_PRIVATE_KEY || '').trim();
  const mode: 'sandbox' | 'production' =
    process.env.TRIPAY_MODE === 'sandbox' ? 'sandbox' : 'production';
  const callbackUrl =
    (process.env.TRIPAY_CALLBACK_URL || '').trim() || 'https://rab.sapalewa.id/api/tripay/callback';
  const returnUrl =
    (process.env.TRIPAY_RETURN_URL || '').trim() || 'https://rab.sapalewa.id/app/langganan';
  const baseUrl =
    mode === 'production'
      ? 'https://tripay.co.id/api'
      : 'https://tripay.co.id/api-sandbox';

  const configured = Boolean(merchantCode && apiKey && privateKey);
  return { merchantCode, apiKey, privateKey, mode, callbackUrl, returnUrl, baseUrl, configured };
}

function safeCompareSignature(expected: string, received: string): boolean {
  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(received, 'utf8');
  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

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

const aiClassifySchema = z.object({
  projectName: z.string().min(1).max(160),
  projectCategory: z.string().min(1).max(80),
  description: z.string().max(2000).optional().default(''),
  buildingArea: z.number().nonnegative().max(1_000_000).optional(),
  floors: z.number().int().min(1).max(100).optional(),
  rooms: z.array(z.string().max(80)).max(50).optional().default([]),
  specifications: z.record(z.string(), z.string().max(120)).optional().default({}),
});

async function startServer() {
  const app = express();
  app.set('trust proxy', true);

  app.use(
    express.json({
      limit: '1mb',
      verify: (req: Request & { rawBody?: string }, _res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    })
  );

  app.get('/api/health', (_req: Request, res: Response) => {
    const tripay = getTripayConfig();
    res.json({
      ok: true,
      tripayConfigured: tripay.configured,
      tripayMode: tripay.mode,
      aiConfigured: Boolean(ai),
    });
  });

  app.get('/api/tripay/status', (_req: Request, res: Response) => {
    const cfg = getTripayConfig();
    res.json({
      configured: cfg.configured,
      mode: cfg.mode,
      merchantCodeConfigured: Boolean(cfg.merchantCode),
      apiKeyConfigured: Boolean(cfg.apiKey),
      privateKeyConfigured: Boolean(cfg.privateKey),
      callbackUrl: cfg.callbackUrl || null,
      returnUrl: cfg.returnUrl || null,
      envKeysRequired: [
        'TRIPAY_MERCHANT_CODE',
        'TRIPAY_API_KEY',
        'TRIPAY_PRIVATE_KEY',
        'TRIPAY_MODE',
        'TRIPAY_CALLBACK_URL',
        'TRIPAY_RETURN_URL',
      ],
    });
  });

  app.get('/api/tripay/channels', async (_req: Request, res: Response) => {
    const cfg = getTripayConfig();
    if (!cfg.configured) {
      res.status(200).json({
        configured: false,
        mode: cfg.mode,
        channels: [],
        message: 'Tripay credentials are not configured on the server.',
      });
      return;
    }

    try {
      const response = await fetch(`${cfg.baseUrl}/merchant/payment-channel`, {
        headers: { Authorization: `Bearer ${cfg.apiKey}` },
      });
      const payload = (await response.json()) as { success?: boolean; data?: unknown[]; message?: string };
      if (!response.ok || !payload.success) {
        res.status(response.status || 502).json({
          configured: true,
          mode: cfg.mode,
          channels: [],
          error: payload.message || 'Failed to retrieve payment channels from Tripay.',
        });
        return;
      }
      res.json({ configured: true, mode: cfg.mode, channels: payload.data || [] });
    } catch (err) {
      console.error('Tripay channels error:', err);
      res.status(502).json({
        configured: true,
        error: 'Unable to reach Tripay payment gateway.',
      });
    }
  });

  app.post('/api/tripay/transactions', async (req: Request, res: Response) => {
    const cfg = getTripayConfig();
    if (!cfg.configured) {
      res.status(503).json({
        configured: false,
        error:
          'Tripay payment gateway is not configured on this server. Set TRIPAY_MERCHANT_CODE, TRIPAY_API_KEY, and TRIPAY_PRIVATE_KEY in server environment variables before accepting live or sandbox payments.',
      });
      return;
    }

    const parsed = createTxSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid transaction payload.', details: parsed.error.flatten() });
      return;
    }

    const data = parsed.data;
    let method = (data.method || '').trim();
    if (!method) {
      try {
        const chRes = await fetch(`${cfg.baseUrl}/merchant/payment-channel`, {
          headers: { Authorization: `Bearer ${cfg.apiKey}` },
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
      .createHmac('sha256', cfg.privateKey)
      .update(`${cfg.merchantCode}${data.merchantRef}${data.amount}`)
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
      callback_url: cfg.callbackUrl || undefined,
      return_url: cfg.returnUrl || undefined,
      expired_time: Math.floor(Date.now() / 1000) + 24 * 60 * 60,
      signature,
    };

    try {
      const response = await fetch(`${cfg.baseUrl}/transaction/create`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      const result = (await response.json()) as { success?: boolean; data?: Record<string, unknown>; message?: string };
      if (!response.ok || !result.success) {
        res.status(response.status || 502).json({
          error: result.message || 'Tripay rejected transaction creation.',
        });
        return;
      }
      res.status(201).json({
        success: true,
        mode: cfg.mode,
        data: result.data,
      });
    } catch (err) {
      console.error('Tripay create transaction error:', err);
      res.status(502).json({ error: 'Failed to communicate with Tripay API.' });
    }
  });

  app.get('/api/tripay/transactions/:reference', async (req: Request, res: Response) => {
    const cfg = getTripayConfig();
    if (!cfg.configured) {
      res.status(503).json({
        configured: false,
        error: 'Tripay payment gateway is not configured on this server.',
      });
      return;
    }

    const reference = String(req.params.reference || '');
    if (!/^[a-zA-Z0-9_-]{4,80}$/.test(reference)) {
      res.status(400).json({ error: 'Invalid transaction reference.' });
      return;
    }

    try {
      const url = new URL(`${cfg.baseUrl}/transaction/detail`);
      url.searchParams.set('reference', reference);
      const response = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${cfg.apiKey}` },
      });
      const result = (await response.json()) as { success?: boolean; data?: unknown; message?: string };
      if (!response.ok || !result.success) {
        res.status(response.status || 502).json({
          error: result.message || 'Could not retrieve transaction status.',
        });
        return;
      }
      res.json({ success: true, data: result.data });
    } catch (err) {
      console.error('Tripay status error:', err);
      res.status(502).json({ error: 'Failed to communicate with Tripay API.' });
    }
  });

  app.post('/api/tripay/callback', (req: Request & { rawBody?: string }, res: Response) => {
    const cfg = getTripayConfig();
    if (!cfg.configured) {
      res.status(503).json({ success: false, message: 'Tripay callback handler is not configured.' });
      return;
    }

    const callbackEvent = String(req.headers['x-callback-event'] || '');
    const receivedSignature = String(req.headers['x-callback-signature'] || '');
    if (callbackEvent !== 'payment_status') {
      res.status(400).json({ success: false, message: 'Unsupported callback event.' });
      return;
    }

    const rawBody = req.rawBody || JSON.stringify(req.body || {});
    const expectedSignature = crypto
      .createHmac('sha256', cfg.privateKey)
      .update(rawBody)
      .digest('hex');

    if (!receivedSignature || !safeCompareSignature(expectedSignature, receivedSignature)) {
      res.status(403).json({ success: false, message: 'Invalid callback signature.' });
      return;
    }

    const payload = req.body as {
      reference?: string;
      merchant_ref?: string;
      status?: string;
    };

    const idempotencyKey = `${payload.reference || ''}:${payload.status || ''}`;
    if (!payload.reference || !payload.merchant_ref || !payload.status) {
      res.status(400).json({ success: false, message: 'Missing required callback fields.' });
      return;
    }

    if (processedTripayEvents.has(idempotencyKey)) {
      res.json({ success: true, duplicate: true });
      return;
    }

    processedTripayEvents.add(idempotencyKey);
    res.json({
      success: true,
      verified: true,
      reference: payload.reference,
      merchantRef: payload.merchant_ref,
      status: payload.status,
    });
  });

  app.post('/api/ai/draft-wbs', async (req: Request, res: Response) => {
    if (!ai) {
      res.status(503).json({
        error: 'AI assistant is not configured on this server. Set GEMINI_API_KEY in Secrets to enable WBS draft suggestions.',
      });
      return;
    }

    const parsed = aiClassifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid input.', details: parsed.error.flatten() });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You are a construction quantity surveyor assistant in Indonesia. Classify the project and propose a structured Work Breakdown Structure (WBS) work group checklist in Indonesian. CRITICAL RULE: NEVER invent prices, unit costs, currency amounts, or financial totals. Only output project classification, recommended work group names, work item descriptions, suggested units, and key engineering inputs the user must verify.',
        input: JSON.stringify(parsed.data),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              classification: { type: 'string' },
              complexityLevel: { type: 'string' },
              engineeringWarnings: { type: 'array', items: { type: 'string' } },
              suggestedGroups: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    code: { type: 'string' },
                    name: { type: 'string' },
                    items: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          name: { type: 'string' },
                          unit: { type: 'string' },
                          verificationNote: { type: 'string' },
                        },
                        required: ['name', 'unit'],
                      },
                    },
                  },
                  required: ['code', 'name', 'items'],
                },
              },
            },
            required: ['classification', 'complexityLevel', 'engineeringWarnings', 'suggestedGroups'],
          },
        },
      });

      const rawText = interaction.output_text?.trim() || '{}';
      res.json({ success: true, data: JSON.parse(rawText) });
    } catch (err) {
      console.error('Gemini draft-wbs error:', err);
      res.status(502).json({
        error: 'Failed to generate WBS draft suggestion from AI service.',
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RAB GENERATOR server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
