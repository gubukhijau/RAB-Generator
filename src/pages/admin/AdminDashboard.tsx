import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DatabaseZap } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDateID, formatIDR } from '../../calculations/format';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import {
  listAllTransactions,
  listUsers,
  seedCentralReferenceDatabase,
} from '../../services/cloudService';
import type { PaymentTransaction, UserProfile } from '../../types';

function monthKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'N/A';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function AdminDashboard() {
  const { notify } = useToast();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [txs, setTxs] = useState<PaymentTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [u, t] = await Promise.all([listUsers(200), listAllTransactions(200)]);
      setUsers(u);
      setTxs(t);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memuat ringkasan Admin.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedCentralReferenceDatabase();
      notify('Data referensi master (paket, kategori, material, tenaga kerja, alat, AHSP, template & pengaturan) berhasil dimuat.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memuat data referensi.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const stats = useMemo(() => {
    const customers = users.filter((u) => u.role !== 'admin');
    const activeSubs = customers.filter((u) => u.subscriptionStatus === 'active').length;
    const expiredSubs = customers.filter((u) => u.subscriptionStatus === 'expired').length;
    const pendingPay = txs.filter((t) => t.status === 'pending').length;
    const paidTxs = txs.filter((t) => t.status === 'paid');
    const totalRevenue = paidTxs.reduce((s, t) => s + (t.amount || 0), 0);
    const currentMonth = monthKey(new Date().toISOString());
    const monthlyRevenue = paidTxs
      .filter((t) => monthKey(t.createdAt) === currentMonth)
      .reduce((s, t) => s + (t.amount || 0), 0);
    const totalRabGenerated = users.reduce((s, u) => s + (u.usageRabCount || 0), 0);
    return {
      totalCustomers: customers.length,
      activeSubs,
      expiredSubs,
      pendingPay,
      totalRevenue,
      monthlyRevenue,
      totalRabGenerated,
    };
  }, [users, txs]);

  const growthSeries = useMemo(() => {
    const counts = new Map<string, number>();
    users.forEach((u) => {
      const k = monthKey(u.createdAt);
      counts.set(k, (counts.get(k) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([month, count]) => ({ month, count }));
  }, [users]);

  const revenueSeries = useMemo(() => {
    const sums = new Map<string, number>();
    txs
      .filter((t) => t.status === 'paid')
      .forEach((t) => {
        const k = monthKey(t.createdAt);
        sums.set(k, (sums.get(k) || 0) + (t.amount || 0));
      });
    return Array.from(sums.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([month, revenue]) => ({ month, revenue }));
  }, [txs]);

  return (
    <DashboardLayout
      mode="admin"
      title="Dashboard Admin"
      breadcrumb="Admin / Ringkasan Platform"
      actions={
        <Button variant="primary" size="sm" onClick={handleSeed} disabled={seeding}>
          <DatabaseZap className="w-3.5 h-3.5" />
          <span>{seeding ? 'Memuat...' : 'Muat Referensi Master'}</span>
        </Button>
      }
    >
      {/* KPI Row */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
          <div className="text-xs font-medium text-[#5F6368]">Total Pelanggan</div>
          <div className="font-mono text-2xl font-bold text-[#202124] tabular-nums mt-1.5">
            {loading ? '—' : stats.totalCustomers}
          </div>
          <div className="text-[11px] text-[#5F6368] mt-1">
            Aktif: {stats.activeSubs} · Kedaluwarsa: {stats.expiredSubs}
          </div>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
          <div className="text-xs font-medium text-[#5F6368]">Total Pendapatan</div>
          <div className="font-mono text-2xl font-bold text-[#202124] tabular-nums mt-1.5">
            {loading ? '—' : formatIDR(stats.totalRevenue)}
          </div>
          <div className="text-[11px] text-[#5F6368] mt-1">
            Bulan ini: {formatIDR(stats.monthlyRevenue)}
          </div>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
          <div className="text-xs font-medium text-[#5F6368]">Pembayaran Pending</div>
          <div className="font-mono text-2xl font-bold text-[#202124] tabular-nums mt-1.5">
            {loading ? '—' : stats.pendingPay}
          </div>
          <Link to="/admin/transaksi" className="text-[11px] font-semibold text-[#202124] hover:underline mt-1 inline-block">
            Tinjau Transaksi
          </Link>
        </div>
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
          <div className="text-xs font-medium text-[#5F6368]">Total RAB Dihasilkan</div>
          <div className="font-mono text-2xl font-bold text-[#202124] tabular-nums mt-1.5">
            {loading ? '—' : stats.totalRabGenerated}
          </div>
          <div className="text-[11px] text-[#5F6368] mt-1">Berdasarkan penghitung penggunaan</div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
          <h2 className="text-sm font-bold text-[#202124] mb-4">Pertumbuhan Pelanggan</h2>
          <div className="h-60">
            {growthSeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#5F6368]">
                Belum ada data registrasi pelanggan.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={growthSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#5F6368' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#5F6368' }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="count" name="Pengguna Baru" stroke="#202124" strokeWidth={2} dot={{ r: 3, fill: '#B9F34A', stroke: '#202124' }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
          <h2 className="text-sm font-bold text-[#202124] mb-4">Pendapatan Langganan (Terbayar)</h2>
          <div className="h-60">
            {revenueSeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[#5F6368]">
                Belum ada transaksi berstatus paid.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#5F6368' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#5F6368' }} />
                  <Tooltip formatter={(value) => formatIDR(Number(value))} />
                  <Bar dataKey="revenue" name="Pendapatan" fill="#B9F34A" stroke="#202124" strokeWidth={1} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#202124]">Transaksi Terbaru</h2>
          <Link to="/admin/transaksi" className="text-xs font-semibold text-[#5F6368] hover:text-[#202124]">
            Lihat Semua
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F4F5F6] border-b border-[#E5E7EB] text-[#5F6368]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Invoice</th>
                <th className="text-left px-4 py-2.5 font-semibold">Pelanggan</th>
                <th className="text-left px-4 py-2.5 font-semibold">Paket</th>
                <th className="text-right px-4 py-2.5 font-semibold">Nominal</th>
                <th className="text-left px-4 py-2.5 font-semibold">Status</th>
                <th className="text-left px-4 py-2.5 font-semibold">Tanggal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {txs.slice(0, 8).map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3 font-mono">{t.merchantRef}</td>
                  <td className="px-4 py-3">{t.userEmail || t.userId}</td>
                  <td className="px-4 py-3">{t.planName}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{formatIDR(t.amount)}</td>
                  <td className="px-4 py-3 font-semibold uppercase">{t.status}</td>
                  <td className="px-4 py-3 text-[#5F6368]">{formatDateID(t.createdAt)}</td>
                </tr>
              ))}
              {txs.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#5F6368]">
                    Belum ada transaksi tercatat.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-6 p-4 rounded-xl bg-white border border-[#E5E7EB] text-xs text-[#5F6368] leading-relaxed">
        <strong className="text-[#202124]">Privasi Pelanggan:</strong> Isi proyek dan dokumen RAB lokal milik pelanggan tetap tersimpan privat di browser masing-masing dan tidak diunggah ke panel Admin.
      </div>
    </DashboardLayout>
  );
}
