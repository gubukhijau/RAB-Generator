import { useEffect, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Copy, Shield } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { DEFAULT_TRIPAY_PUBLIC_SETTINGS } from '../../config/constants';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { fetchTripayStatus, type TripayStatusResponse } from '../../services/apiService';
import { getSettingDoc, saveSettingDoc } from '../../services/cloudService';

const CHANNEL_OPTIONS = ['BRIVA', 'BNIVA', 'MANDIRIVA', 'BCAVA', 'QRIS', 'QRISC', 'ALFAMART', 'INDOMARET', 'OVO', 'DANA'];
const DEFAULT_CALLBACK_URL = 'https://rab.sapalewa.id/api/tripay/callback';
const DEFAULT_RETURN_URL = 'https://rab.sapalewa.id/app/langganan';

export function AdminTripaySettings() {
  const { notify } = useToast();
  const [serverStatus, setServerStatus] = useState<TripayStatusResponse | null>(null);
  const [config, setConfig] = useState(DEFAULT_TRIPAY_PUBLIC_SETTINGS);
  const [saving, setSaving] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const callbackUrl = serverStatus?.callbackUrl || DEFAULT_CALLBACK_URL;
  const returnUrl = serverStatus?.returnUrl || DEFAULT_RETURN_URL;

  const copyUrl = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      notify('URL disalin ke clipboard.', 'success');
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      notify('Gagal menyalin URL.', 'error');
    }
  };

  useEffect(() => {
    fetchTripayStatus().then(setServerStatus).catch(() => undefined);
    getSettingDoc('tripay_public', DEFAULT_TRIPAY_PUBLIC_SETTINGS).then(setConfig);
  }, []);

  const toggleChannel = (code: string) => {
    setConfig((prev) => {
      const exists = prev.enabledChannels.includes(code);
      return {
        ...prev,
        enabledChannels: exists
          ? prev.enabledChannels.filter((c) => c !== code)
          : [...prev.enabledChannels, code],
      };
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSettingDoc('tripay_public', config as unknown as Record<string, unknown>);
      notify('Preferensi non-rahasia Tripay tersimpan.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      mode="admin"
      title="Pengaturan Tripay"
      breadcrumb="Admin / Pengaturan Tripay"
    >
      <div className="max-w-3xl space-y-6">
        {/* Server Secrets Status */}
        <div
          className={`p-5 rounded-xl border ${
            serverStatus?.configured
              ? 'bg-[#F2FCE0] border-[#B9F34A]'
              : 'bg-[#FFFBEB] border-[#FDE68A]'
          }`}
        >
          <div className="flex items-start gap-3">
            {serverStatus?.configured ? (
              <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
            )}
            <div className="text-xs space-y-1.5 flex-1 min-w-0">
              <div className="text-sm font-bold text-[#202124]">
                Status Gateway Server: {serverStatus?.configured ? 'TERKONFIGURASI' : 'BELUM TERKONFIGURASI'}
              </div>
              <p className="text-[#5F6368] leading-relaxed">
                Demi keamanan, <strong>API Key</strong> dan <strong>Private Key</strong> Tripay tidak pernah disimpan di database client atau dikirim ke browser. Konfigurasikan variabel berikut pada Environment Variables Vercel Anda:
              </p>
              <div className="font-mono text-[11px] text-[#202124] grid sm:grid-cols-2 gap-1 pt-1">
                <div>TRIPAY_MERCHANT_CODE: {serverStatus?.merchantCodeConfigured ? 'Set' : 'Belum diisi'}</div>
                <div>TRIPAY_API_KEY: {serverStatus?.apiKeyConfigured ? 'Set' : 'Belum diisi'}</div>
                <div>TRIPAY_PRIVATE_KEY: {serverStatus?.privateKeyConfigured ? 'Set' : 'Belum diisi'}</div>
                <div>TRIPAY_MODE: {serverStatus?.mode || 'production'}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Copyable Webhook / Return URLs for Vercel */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4 text-xs">
          <div className="pb-3 border-b border-[#E5E7EB]">
            <h2 className="text-sm font-bold text-[#202124]">URL Webhook / Callback &amp; Return (Vercel)</h2>
            <p className="text-[#5F6368] mt-0.5">
              Salin URL di bawah ini ke Dashboard Merchant Tripay pada pengaturan Callback URL (menggunakan Vercel Serverless Functions di folder <span className="font-mono">/api/tripay/</span>).
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <div className="font-semibold text-[#202124] mb-1">URL Callback / Webhook (POST)</div>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={callbackUrl}
                  className="flex-1 px-3 py-2 bg-[#F4F5F6] border border-[#E5E7EB] rounded-lg font-mono text-xs text-[#202124]"
                />
                <Button variant="secondary" size="sm" onClick={() => copyUrl('callback', callbackUrl)}>
                  {copiedKey === 'callback' ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'callback' ? 'Tersalin' : 'Salin'}</span>
                </Button>
              </div>
            </div>

            <div>
              <div className="font-semibold text-[#202124] mb-1">URL Return Pelanggan</div>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={returnUrl}
                  className="flex-1 px-3 py-2 bg-[#F4F5F6] border border-[#E5E7EB] rounded-lg font-mono text-xs text-[#202124]"
                />
                <Button variant="secondary" size="sm" onClick={() => copyUrl('return', returnUrl)}>
                  {copiedKey === 'return' ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'return' ? 'Tersalin' : 'Salin'}</span>
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Non-secret display & channel preferences */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4 text-xs">
          <div className="flex items-center gap-2 pb-3 border-b border-[#E5E7EB]">
            <Shield className="w-4 h-4 text-[#202124]" />
            <h2 className="text-sm font-bold text-[#202124]">Preferensi Publik &amp; Kanal Pembayaran</h2>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="font-semibold">Label Mode Tampilan</span>
              <select
                value={config.mode}
                onChange={(e) => setConfig({ ...config, mode: e.target.value as 'sandbox' | 'production' })}
                className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
              >
                <option value="sandbox">Sandbox (Uji Coba)</option>
                <option value="production">Production (Live)</option>
              </select>
            </label>
            <label className="block">
              <span className="font-semibold">Merchant Code (Referensi Tampilan)</span>
              <input
                value={config.merchantCodeDisplay}
                onChange={(e) => setConfig({ ...config, merchantCodeDisplay: e.target.value })}
                placeholder="Contoh: T12345"
                className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
              />
            </label>
          </div>

          <div>
            <div className="font-semibold mb-2">Kanal Pembayaran yang Ditawarkan</div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {CHANNEL_OPTIONS.map((ch) => (
                <label
                  key={ch}
                  className="flex items-center gap-2 px-3 py-2 border border-[#E5E7EB] rounded-lg cursor-pointer hover:bg-[#F4F5F6]"
                >
                  <input
                    type="checkbox"
                    checked={config.enabledChannels.includes(ch)}
                    onChange={() => toggleChannel(ch)}
                  />
                  <span className="font-mono text-[11px]">{ch}</span>
                </label>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="font-semibold">Catatan Pembayaran untuk Pelanggan</span>
            <textarea
              rows={3}
              value={config.instructionsNote}
              onChange={(e) => setConfig({ ...config, instructionsNote: e.target.value })}
              className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
            />
          </label>

          <div className="pt-2 flex justify-end">
            <Button variant="primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan Tripay'}
            </Button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
