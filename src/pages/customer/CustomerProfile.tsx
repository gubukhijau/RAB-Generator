import { useEffect, useState } from 'react';
import { formatDateID } from '../../calculations/format';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { updateOwnProfile } from '../../services/cloudService';

export function CustomerProfile() {
  const { profile, firebaseUser, refreshProfile } = useAuth();
  const { notify } = useToast();
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName || '');
    setPhone(profile.phone || '');
    setCompany(profile.company || '');
    setAddress(profile.address || '');
  }, [profile]);

  const handleSave = async () => {
    if (!firebaseUser) return;
    if (!displayName.trim()) {
      notify('Nama wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateOwnProfile(firebaseUser.uid, { displayName: displayName.trim(), phone, company, address });
      await refreshProfile();
      notify('Profil berhasil diperbarui.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memperbarui profil.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout mode="customer" title="Profil Akun" breadcrumb="Workspace / Profil">
      <div className="max-w-2xl space-y-6">
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4 text-xs">
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block sm:col-span-2">
              <span className="font-semibold">Email (Google Auth)</span>
              <input value={profile?.email || ''} disabled className="mt-1 w-full px-3 py-2 bg-[#F4F5F6] border border-[#E5E7EB] rounded-lg text-sm text-[#5F6368]" />
            </label>
            <label className="block">
              <span className="font-semibold">Nama Lengkap</span>
              <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm" />
            </label>
            <label className="block">
              <span className="font-semibold">Nomor Telepon / WhatsApp</span>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm" />
            </label>
            <label className="block sm:col-span-2">
              <span className="font-semibold">Nama Perusahaan / Biro</span>
              <input value={company} onChange={(e) => setCompany(e.target.value)} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm" />
            </label>
            <label className="block sm:col-span-2">
              <span className="font-semibold">Alamat</span>
              <textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm" />
            </label>
          </div>
          <div className="flex justify-end pt-2">
            <Button variant="primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Profil'}
            </Button>
          </div>
        </div>

        <div className="bg-[#F4F5F6] border border-[#E5E7EB] rounded-xl p-5 text-xs space-y-1.5">
          <div><strong>Status Akun:</strong> {profile?.accountStatus?.toUpperCase()}</div>
          <div><strong>Paket Langganan:</strong> {profile?.subscriptionPlanName || 'Free Trial'} ({profile?.subscriptionStatus?.toUpperCase()})</div>
          <div><strong>Berakhir:</strong> {formatDateID(profile?.subscriptionExpiresAt)}</div>
          <div><strong>Terdaftar:</strong> {formatDateID(profile?.createdAt)}</div>
        </div>
      </div>
    </DashboardLayout>
  );
}
