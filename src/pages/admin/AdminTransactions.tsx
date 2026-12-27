import { useEffect, useMemo, useState } from 'react';
import { formatDateTimeID, formatIDR } from '../../calculations/format';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { listAllTransactions, updateTransactionByAdmin } from '../../services/cloudService';
import type { PaymentTransaction, TransactionStatus } from '../../types';

const STATUS_TABS: ('all' | TransactionStatus)[] = ['all', 'pending', 'paid', 'expired', 'failed'];

export function AdminTransactions() {
  const { notify } = useToast();
  const [txs, setTxs] = useState<PaymentTransaction[]>([]);
  const [filter, setFilter] = useState<'all' | TransactionStatus>('all');

  const load = async () => {
    try {
      setTxs(await listAllTransactions(200));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memuat transaksi.', 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    if (filter === 'all') return txs;
    return txs.filter((t) => t.status === filter);
  }, [txs, filter]);

  const markFailed = async (tx: PaymentTransaction) => {
    try {
      await updateTransactionByAdmin(tx.id, { status: 'failed' });
      notify(`Transaksi ${tx.merchantRef} ditandai gagal.`, 'success');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memperbarui status transaksi.', 'error');
    }
  };

  return (
    <DashboardLayout
      mode="admin"
      title="Riwayat Transaksi"
      breadcrumb="Admin / Transaksi"
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold uppercase border cursor-pointer transition-colors ${
              filter === tab
                ? 'bg-[#B9F34A] border-[#B9F34A] text-[#202124]'
                : 'bg-white border-[#E5E7EB] text-[#5F6368] hover:text-[#202124]'
            }`}
          >
            {tab === 'all' ? 'Semua' : tab}
          </button>
        ))}
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F4F5F6] border-b border-[#E5E7EB] text-[#5F6368]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Invoice</th>
                <th className="text-left px-4 py-2.5 font-semibold">Ref Tripay</th>
                <th className="text-left px-4 py-2.5 font-semibold">Pelanggan</th>
                <th className="text-left px-4 py-2.5 font-semibold">Paket</th>
                <th className="text-left px-4 py-2.5 font-semibold">Metode</th>
                <th className="text-right px-4 py-2.5 font-semibold">Nominal</th>
                <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                <th className="text-left px-4 py-2.5 font-semibold">Tanggal</th>
                <th className="text-right px-4 py-2.5 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filtered.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3 font-mono">{t.merchantRef}</td>
                  <td className="px-4 py-3 font-mono text-[#5F6368]">{t.tripayReference || '-'}</td>
                  <td className="px-4 py-3">{t.userEmail || t.userId}</td>
                  <td className="px-4 py-3">{t.planName}</td>
                  <td className="px-4 py-3 font-mono">{t.paymentMethod || '-'}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{formatIDR(t.amount)}</td>
                  <td className="px-4 py-3 font-semibold uppercase">{t.status}</td>
                  <td className="px-4 py-3 text-[#5F6368] whitespace-nowrap">{formatDateTimeID(t.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    {t.status === 'pending' && (
                      <Button variant="danger" size="sm" onClick={() => markFailed(t)}>
                        Tolak
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-[#5F6368]">
                    Belum ada transaksi pada filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4 text-[11px] text-[#5F6368]">
        Catatan: Status pembayaran lunas (<span className="font-mono">paid</span>) hanya boleh dikonfirmasi melalui verifikasi callback HMAC-SHA256 Tripay di server atau tinjauan manual terverifikasi.
      </div>
    </DashboardLayout>
  );
}
