import { useEffect, useState } from 'react';
import { AlertCircle, Check } from 'lucide-react';
import { daysRemaining, formatDateID, formatIDR, generateId } from '../../calculations/format';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { getReferencePlans } from '../../database/seedCentralData';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import {
  createTripayTransactionApi,
  fetchTripayStatus,
  type TripayStatusResponse,
} from '../../services/apiService';
import {
  createPendingTransaction,
  listSubscriptionPlans,
  listUserTransactions,
} from '../../services/cloudService';
import type { PaymentTransaction, SubscriptionPlan } from '../../types';

export function CustomerSubscription() {
  const { firebaseUser, profile } = useAuth();
  const uid = firebaseUser?.uid || '';
  const { notify } = useToast();

  const [plans, setPlans] = useState<SubscriptionPlan[]>(getReferencePlans());
  const [txs, setTxs] = useState<PaymentTransaction[]>([]);
  const [tripayStatus, setTripayStatus] = useState<TripayStatusResponse | null>(null);

  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    listSubscriptionPlans(50)
      .then((res) => {
        const active = res.filter((p) => p.active);
        if (active.length) setPlans(active);
      })
      .catch(() => undefined);

    if (uid) {
      listUserTransactions(uid, 50).then(setTxs).catch(() => undefined);
    }

    fetchTripayStatus().then(setTripayStatus).catch(() => undefined);
  }, [uid]);

  const handleCheckout = async () => {
    if (!selectedPlan || !firebaseUser) return;
    const amount =
      selectedPlan.promoPrice && selectedPlan.promoPrice < selectedPlan.price
        ? selectedPlan.promoPrice
        : selectedPlan.price;

    if (amount <= 0) {
      notify('Paket gratis tidak memerlukan pembayaran gateway.', 'info');
      setSelectedPlan(null);
      return;
    }

    setCreating(true);
    try {
      const merchantRef = `INV-${Date.now().toString(36).toUpperCase()}`;
      const apiRes = await createTripayTransactionApi({
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        amount,
        customerName: profile?.displayName || firebaseUser.displayName || 'Pelanggan',
        customerEmail: firebaseUser.email || '',
        customerPhone: profile?.phone || '08000000000',
        merchantRef,
      });

      const checkoutUrl = String(apiRes.data?.checkout_url || '');
      const resolvedMethod = String(apiRes.data?.payment_method || '');

      const txRecord: PaymentTransaction = {
        id: generateId('tx'),
        userId: uid,
        userEmail: firebaseUser.email || '',
        planId: selectedPlan.id,
        planName: selectedPlan.name,
        amount,
        currency: 'IDR',
        paymentMethod: resolvedMethod,
        merchantRef,
        tripayReference: String(apiRes.data?.reference || ''),
        checkoutUrl,
        status: 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await createPendingTransaction(txRecord);
      setTxs((prev) => [txRecord, ...prev]);
      setSelectedPlan(null);

      // Direct redirect to Tripay hosted checkout page (allowlist HTTPS tripay.co.id only)
      let safeCheckoutUrl: string | null = null;
      if (checkoutUrl) {
        try {
          const parsed = new URL(checkoutUrl);
          if (
            parsed.protocol === 'https:' &&
            (parsed.hostname === 'tripay.co.id' || parsed.hostname.endsWith('.tripay.co.id'))
          ) {
            safeCheckoutUrl = parsed.toString();
          }
        } catch {
          safeCheckoutUrl = null;
        }
      }

      if (safeCheckoutUrl) {
        notify('Mengalihkan ke halaman pembayaran Tripay...', 'success');
        window.location.assign(safeCheckoutUrl);
      } else {
        notify('Tagihan Tripay berhasil dibuat. Selesaikan pembayaran sesuai instruksi.', 'success');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal membuat transaksi.', 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <DashboardLayout mode="customer" title="Langganan & Tagihan" breadcrumb="Workspace / Langganan">
      {/* Current Subscription Summary */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs text-[#5F6368]">Paket Aktif Saat Ini</div>
          <div className="text-xl font-bold text-[#202124] mt-0.5">
            {profile?.subscriptionPlanName || 'Free Trial'}
          </div>
          <div className="text-xs text-[#5F6368] mt-1">
            Status: <strong className="text-[#202124] uppercase">{profile?.subscriptionStatus || 'trial'}</strong> · Berakhir {formatDateID(profile?.subscriptionExpiresAt)} ({daysRemaining(profile?.subscriptionExpiresAt)} hari tersisa)
          </div>
        </div>
        <div className="text-xs text-[#5F6368] max-w-xs">
          Aktivasi paket berbayar diproses setelah callback pembayaran Tripay terverifikasi secara kriptografis di server.
        </div>
      </div>

      {tripayStatus && !tripayStatus.configured && (
        <div className="mb-6 p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-3 text-xs text-[#92400E]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong>Gateway Tripay Belum Dikonfigurasi:</strong> Server belum memiliki kredensial <span className="font-mono">TRIPAY_MERCHANT_CODE</span>, <span className="font-mono">TRIPAY_API_KEY</span>, dan <span className="font-mono">TRIPAY_PRIVATE_KEY</span>. Transaksi berbayar tidak akan disimulasikan sebelum kredensial Sandbox/Production dipasang oleh Admin.
          </div>
        </div>
      )}

      {/* Plans Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        {plans.map((p) => {
          const price = p.promoPrice && p.promoPrice < p.price ? p.promoPrice : p.price;
          return (
            <div key={p.id} className={`bg-white rounded-xl p-5 flex flex-col border ${p.recommended ? 'border-[#202124]' : 'border-[#E5E7EB]'}`}>
              <div className="text-base font-bold text-[#202124]">{p.name}</div>
              <div className="font-mono text-xl font-bold mt-2 tabular-nums">
                {price === 0 ? 'Gratis' : formatIDR(price)}
              </div>
              <div className="text-[11px] text-[#5F6368] mb-4">{p.durationDays} hari</div>
              <ul className="space-y-1.5 text-xs text-[#202124] flex-1 mb-5">
                {(p.features || []).map((f) => (
                  <li key={f} className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Button
                variant={p.recommended ? 'primary' : 'secondary'}
                size="sm"
                className="w-full"
                onClick={() => setSelectedPlan(p)}
                disabled={price === 0}
              >
                {price === 0 ? 'Paket Dasar' : `Pilih ${p.name}`}
              </Button>
            </div>
          );
        })}
      </div>

      {/* Transaction History */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB]">
          <h2 className="text-sm font-bold text-[#202124]">Riwayat Transaksi &amp; Invoice</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F4F5F6] border-b border-[#E5E7EB] text-[#5F6368]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Invoice</th>
                <th className="text-left px-4 py-2.5 font-semibold">Paket</th>
                <th className="text-left px-4 py-2.5 font-semibold">Metode</th>
                <th className="text-right px-4 py-2.5 font-semibold">Nominal</th>
                <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                <th className="text-left px-4 py-2.5 font-semibold">Tanggal</th>
                <th className="text-right px-4 py-2.5 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {txs.map((t) => {
                let payHref: string | null = null;
                if (t.status === 'pending' && t.checkoutUrl) {
                  try {
                    const u = new URL(t.checkoutUrl);
                    if (u.protocol === 'https:' && (u.hostname === 'tripay.co.id' || u.hostname.endsWith('.tripay.co.id'))) {
                      payHref = u.toString();
                    }
                  } catch {
                    payHref = null;
                  }
                }
                return (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-mono">{t.merchantRef}</td>
                    <td className="px-4 py-3">{t.planName}</td>
                    <td className="px-4 py-3 font-mono">{t.paymentMethod || '-'}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{formatIDR(t.amount)}</td>
                    <td className="px-4 py-3 font-semibold uppercase">{t.status}</td>
                    <td className="px-4 py-3 text-[#5F6368]">{formatDateID(t.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      {payHref ? (
                        <a
                          href={payHref}
                          className="text-xs font-semibold text-[#202124] underline hover:no-underline"
                        >
                          Bayar
                        </a>
                      ) : (
                        <span className="text-[#9CA3AF]">-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {txs.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-[#5F6368]">Belum ada riwayat transaksi.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(selectedPlan)}
        onClose={() => setSelectedPlan(null)}
        title={selectedPlan ? `Checkout: ${selectedPlan.name}` : ''}
      >
        {selectedPlan && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-lg bg-[#F4F5F6] flex justify-between items-center font-mono">
              <span className="font-sans text-[#5F6368]">Total Tagihan</span>
              <span className="text-base font-bold text-[#202124]">
                {formatIDR(selectedPlan.promoPrice && selectedPlan.promoPrice < selectedPlan.price ? selectedPlan.promoPrice : selectedPlan.price)}
              </span>
            </div>

            <p className="text-[#5F6368] leading-relaxed">
              Setelah menekan tombol di bawah, Anda akan diarahkan langsung ke halaman pembayaran resmi <strong>Tripay</strong>.
            </p>

            {!tripayStatus?.configured && (
              <p className="text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] p-3 rounded-lg">
                Server Tripay belum terkonfigurasi. Menekan tombol di bawah akan mengembalikan pesan konfigurasi server (tidak akan membuat transaksi palsu).
              </p>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
              <Button variant="secondary" onClick={() => setSelectedPlan(null)}>Batal</Button>
              <Button variant="primary" onClick={handleCheckout} disabled={creating}>
                {creating ? 'Mengalihkan...' : 'Lanjut Pembayaran'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
