export interface TripayStatusResponse {
  configured: boolean;
  mode: 'sandbox' | 'production';
  merchantCodeConfigured: boolean;
  apiKeyConfigured: boolean;
  privateKeyConfigured: boolean;
  callbackUrl: string | null;
  returnUrl: string | null;
  envKeysRequired: string[];
}

export interface TripayChannel {
  code: string;
  name: string;
  group?: string;
  active?: boolean;
}

export interface AiWbsSuggestion {
  classification: string;
  complexityLevel: string;
  engineeringWarnings: string[];
  suggestedGroups: {
    code: string;
    name: string;
    items: { name: string; unit: string; verificationNote?: string }[];
  }[];
}

export async function fetchTripayStatus(): Promise<TripayStatusResponse> {
  const res = await fetch('/api/tripay/status');
  if (!res.ok) throw new Error('Gagal memeriksa status server Tripay.');
  return res.json();
}

export async function fetchTripayChannels(): Promise<{ configured: boolean; mode: 'sandbox' | 'production'; channels: TripayChannel[]; message?: string; error?: string }> {
  const res = await fetch('/api/tripay/channels');
  return res.json();
}

export async function createTripayTransactionApi(payload: {
  planId: string;
  planName: string;
  amount: number;
  method?: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  merchantRef: string;
}): Promise<{ success?: boolean; configured?: boolean; mode?: string; data?: Record<string, unknown>; error?: string }> {
  const res = await fetch('/api/tripay/transactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || 'Transaksi Tripay tidak dapat dibuat.');
  return body;
}

export async function requestAiWbsDraft(payload: {
  projectName: string;
  projectCategory: string;
  description: string;
  buildingArea?: number;
  floors?: number;
  rooms?: string[];
  specifications?: Record<string, string>;
}): Promise<AiWbsSuggestion> {
  const res = await fetch('/api/ai/draft-wbs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await res.json();
  if (!res.ok || !body.data) throw new Error(body.error || 'Layanan asisten AI tidak tersedia.');
  return body.data as AiWbsSuggestion;
}
