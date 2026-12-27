import { useEffect, useMemo, useState } from 'react';
import { Search, Settings2 } from 'lucide-react';
import { formatDateID, formatIDR } from '../../calculations/format';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import {
  listSubscriptionPlans,
  listUserTransactions,
  listUsers,
  updateUserByAdmin,
} from '../../services/cloudService';
import type {
  AccountStatus,
  PaymentTransaction,
  SubscriptionPlan,
  SubscriptionStatus,
  UserProfile,
} from '../../types';

export function AdminCustomers() {
  const { notify } = useToast();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [queryText, setQueryText] = useState('');
  const [selected, setSelected] = useState<UserProfile | null>(null);
  const [userTxs, setUserTxs] = useState<PaymentTransaction[]>([]);
  const [saving, setSaving] = useState(false);

  const [accountStatus, setAccountStatus] = useState<AccountStatus>('active');
  const [subStatus, setSubStatus] = useState<SubscriptionStatus>('trial');
  const [planId, setPlanId] = useState('');
  const [expiresDate, setExpiresDate] = useState('');

  const load = async () => {
    try {
      const [u, p] = await Promise.all([listUsers(200), listSubscriptionPlans(50)]);
      setUsers(u);
      setPlans(p);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memuat daftar pelanggan.', 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openManage = async (u: UserProfile) => {
    setSelected(u);
    setAccountStatus(u.accountStatus || 'active');
    setSubStatus(u.subscriptionStatus || 'trial');
    setPlanId(u.subscriptionPlanId || '');
    setExpiresDate(u.subscriptionExpiresAt ? u.subscriptionExpiresAt.slice(0, 10) : '');
    try {
      setUserTxs(await listUserTransactions(u.uid, 30));
    } catch {
      setUserTxs([]);
    }
  };

  const extendDays = (days: number) => {
    const base = expiresDate ? new Date(`${expiresDate}T00:00:00`) : new Date();
    const start = base.getTime() > Date.now() ? base : new Date();
    const next = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
    setExpiresDate(next.toISOString().slice(0, 10));
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const plan = plans.find((p) => p.id === planId);
      await updateUserByAdmin(selected.uid, {
        accountStatus,
        subscriptionStatus: subStatus,
        subscriptionPlanId: planId || selected.subscriptionPlanId,
        subscriptionPlanName: plan ? plan.name : selected.subscriptionPlanName,
        subscriptionExpiresAt: expiresDate ? new Date(`${expiresDate}T23:59:59`).toISOString() : selected.subscriptionExpiresAt,
      });
      notify('Data langganan pelanggan diperbarui.', 'success');
      setSelected(null);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memperbarui pelanggan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return users.filter((u) => {
      if (!q) return true;
      return (
        u.displayName?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.company?.toLowerCase().includes(q)
      );
    });
  }, [users, queryText]);

  return (
    <DashboardLayout
      mode="admin"
      title="Manajemen Pelanggan"
      breadcrumb="Admin / Pelanggan"
    >
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-sm w-full">
          <Search className="w-4 h-4 text-[#5F6368] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Cari nama, email, atau perusahaan..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-[#E5E7EB] rounded-lg text-sm"
          />
        </div>
        <div className="text-xs text-[#5F6368]">Total tampil: {filtered.length} akun</div>
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F4F5F6] border-b border-[#E5E7EB] text-[#5F6368]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Pelanggan</th>
                <th className="text-left px-4 py-2.5 font-semibold">Peran</th>
                <th className="text-left px-4 py-2.5 font-semibold">Status Akun</th>
                <th className="text-left px-4 py-2.5 font-semibold">Paket</th>
                <th className="text-left px-4 py-2.5 font-semibold">Berakhir</th>
                <th className="text-left px-4 py-2.5 font-semibold">Terdaftar</th>
                <th className="text-right px-4 py-2.5 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filtered.map((u) => (
                <tr key={u.uid} className="hover:bg-[#F9FAFB]">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#202124]">{u.displayName}</div>
                    <div className="text-[#5F6368]">{u.email}</div>
                  </td>
                  <td className="px-4 py-3 uppercase font-mono text-[11px]">{u.role}</td>
                  <td className="px-4 py-3 font-semibold uppercase">{u.accountStatus}</td>
                  <td className="px-4 py-3">
                    <div>{u.subscriptionPlanName || 'Free Trial'}</div>
                    <div className="text-[11px] text-[#5F6368] uppercase">{u.subscriptionStatus}</div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDateID(u.subscriptionExpiresAt)}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-[#5F6368]">{formatDateID(u.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="secondary" size="sm" onClick={() => openManage(u)}>
                      <Settings2 className="w-3.5 h-3.5" />
                      <span>Kelola</span>
                    </Button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#5F6368]">
                    Tidak ada pelanggan yang sesuai pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Kelola: ${selected.displayName}` : ''}
        size="lg"
      >
        {selected && (
          <div className="space-y-5 text-xs">
            <div className="grid sm:grid-cols-2 gap-4 bg-[#F4F5F6] p-4 rounded-xl border border-[#E5E7EB]">
              <div><strong>Email:</strong> {selected.email}</div>
              <div><strong>Perusahaan:</strong> {selected.company || '-'}</div>
              <div><strong>Telepon:</strong> {selected.phone || '-'}</div>
              <div><strong>RAB Tercatat:</strong> {selected.usageRabCount || 0}</div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="font-semibold">Status Akun</span>
                <select
                  value={accountStatus}
                  onChange={(e) => setAccountStatus(e.target.value as AccountStatus)}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                >
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                  <option value="blocked">Blocked</option>
                </select>
              </label>

              <label className="block">
                <span className="font-semibold">Status Langganan</span>
                <select
                  value={subStatus}
                  onChange={(e) => setSubStatus(e.target.value as SubscriptionStatus)}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                >
                  <option value="trial">Trial</option>
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="expired">Expired</option>
                  <option value="suspended">Suspended</option>
                </select>
              </label>

              <label className="block">
                <span className="font-semibold">Paket Langganan</span>
                <select
                  value={planId}
                  onChange={(e) => setPlanId(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                >
                  <option value="">-- Pertahankan Saat Ini --</option>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.durationDays} hari)</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="font-semibold">Tanggal Kedaluwarsa</span>
                <input
                  type="date"
                  value={expiresDate}
                  onChange={(e) => setExpiresDate(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[#5F6368]">Perpanjang cepat:</span>
              <Button variant="secondary" size="sm" onClick={() => extendDays(30)}>+30 Hari</Button>
              <Button variant="secondary" size="sm" onClick={() => extendDays(90)}>+90 Hari</Button>
              <Button variant="secondary" size="sm" onClick={() => extendDays(365)}>+365 Hari</Button>
            </div>

            <div className="border-t border-[#E5E7EB] pt-4">
              <h3 className="font-bold text-[#202124] mb-2">Riwayat Pembayaran Pelanggan</h3>
              {userTxs.length === 0 ? (
                <p className="text-[#5F6368]">Belum ada riwayat transaksi.</p>
              ) : (
                <div className="border border-[#E5E7EB] rounded-lg overflow-hidden">
                  <table className="w-full text-[11px]">
                    <thead className="bg-[#F4F5F6] border-b border-[#E5E7EB]">
                      <tr>
                        <th className="text-left px-3 py-2">Invoice</th>
                        <th className="text-left px-3 py-2">Paket</th>
                        <th className="text-right px-3 py-2">Nominal</th>
                        <th className="text-left px-3 py-2">Status</th>
                        <th className="text-left px-3 py-2">Tanggal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB]">
                      {userTxs.map((tx) => (
                        <tr key={tx.id}>
                          <td className="px-3 py-2 font-mono">{tx.merchantRef}</td>
                          <td className="px-3 py-2">{tx.planName}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">{formatIDR(tx.amount)}</td>
                          <td className="px-3 py-2 uppercase font-semibold">{tx.status}</td>
                          <td className="px-3 py-2">{formatDateID(tx.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
              <Button variant="secondary" onClick={() => setSelected(null)}>Batal</Button>
              <Button variant="primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
