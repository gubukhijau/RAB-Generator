import { useEffect, useState } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { formatIDR, generateId } from '../../calculations/format';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import {
  deleteSubscriptionPlan,
  listSubscriptionPlans,
  saveSubscriptionPlan,
} from '../../services/cloudService';
import type { SubscriptionPlan } from '../../types';

export function AdminPlans() {
  const { notify } = useToast();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [editing, setEditing] = useState<SubscriptionPlan | null>(null);
  const [featuresText, setFeaturesText] = useState('');

  const load = async () => {
    try {
      setPlans(await listSubscriptionPlans(50));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memuat paket langganan.', 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openEditor = (p?: SubscriptionPlan) => {
    if (p) {
      setEditing({ ...p });
      setFeaturesText((p.features || []).join('\n'));
    } else {
      setEditing({
        id: generateId('plan'),
        name: '',
        description: '',
        price: 0,
        promoPrice: null,
        durationDays: 30,
        trialDays: 0,
        maxProjects: 10,
        maxRabDocs: 30,
        aiAllowance: 10,
        allowPdfExport: true,
        allowExcelExport: true,
        recommended: false,
        active: true,
        features: [],
        updatedAt: new Date().toISOString(),
      });
      setFeaturesText('');
    }
  };

  const handleSave = async () => {
    if (!editing || !editing.name.trim()) {
      notify('Nama paket wajib diisi.', 'error');
      return;
    }
    const clean: SubscriptionPlan = {
      ...editing,
      name: editing.name.trim(),
      price: Number(editing.price) || 0,
      promoPrice: editing.promoPrice && Number(editing.promoPrice) > 0 ? Number(editing.promoPrice) : null,
      durationDays: Math.max(1, Number(editing.durationDays) || 30),
      trialDays: Math.max(0, Number(editing.trialDays) || 0),
      maxProjects: Number(editing.maxProjects),
      maxRabDocs: Number(editing.maxRabDocs),
      aiAllowance: Math.max(0, Number(editing.aiAllowance) || 0),
      features: featuresText.split('\n').map((s) => s.trim()).filter(Boolean),
    };
    try {
      await saveSubscriptionPlan(clean);
      notify('Paket langganan tersimpan.', 'success');
      setEditing(null);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan paket.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteSubscriptionPlan(id);
      notify('Paket langganan dihapus.', 'success');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menghapus paket.', 'error');
    }
  };

  return (
    <DashboardLayout
      mode="admin"
      title="Paket Langganan"
      breadcrumb="Admin / Paket Langganan"
      actions={
        <Button variant="primary" size="sm" onClick={() => openEditor()}>
          <Plus className="w-3.5 h-3.5" />
          <span>Tambah Paket</span>
        </Button>
      }
    >
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
        {plans.map((p) => (
          <div key={p.id} className={`bg-white rounded-xl p-5 border flex flex-col ${p.recommended ? 'border-[#202124]' : 'border-[#E5E7EB]'}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#202124]">{p.name}</h3>
                <div className="text-[11px] text-[#5F6368]">
                  {p.active ? 'Aktif' : 'Nonaktif'}
                  {p.recommended ? ' · Rekomendasi' : ''}
                  {' · '}
                  {p.durationDays} hari
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Button variant="secondary" size="sm" onClick={() => openEditor(p)}>
                  <Pencil className="w-3.5 h-3.5" />
                </Button>
                <Button variant="danger" size="sm" onClick={() => handleDelete(p.id)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>

            <div className="mt-3 mb-3">
              {p.promoPrice && p.promoPrice < p.price && (
                <div className="font-mono text-xs text-[#5F6368] line-through tabular-nums">{formatIDR(p.price)}</div>
              )}
              <div className="font-mono text-xl font-bold text-[#202124] tabular-nums">
                {formatIDR(p.promoPrice && p.promoPrice < p.price ? p.promoPrice : p.price)}
              </div>
            </div>

            <div className="text-[11px] text-[#5F6368] space-y-0.5 mb-3">
              <div>Maks. Proyek: {p.maxProjects === -1 ? 'Tanpa batas' : p.maxProjects}</div>
              <div>Maks. RAB: {p.maxRabDocs === -1 ? 'Tanpa batas' : p.maxRabDocs}</div>
              <div>Kuota AI WBS: {p.aiAllowance ?? 0}</div>
              <div>Ekspor: {p.allowPdfExport ? 'PDF' : '-'} / {p.allowExcelExport ? 'Excel' : '-'}</div>
            </div>

            <ul className="space-y-1 text-xs text-[#202124] flex-1">
              {(p.features || []).map((f) => (
                <li key={f} className="flex items-start gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {plans.length === 0 && (
          <div className="col-span-full bg-white border border-[#E5E7EB] rounded-xl p-10 text-center text-xs text-[#5F6368]">
            Belum ada paket langganan. Gunakan tombol "Muat Referensi Master" di Dashboard Admin atau tambah paket baru.
          </div>
        )}
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Kelola Paket Langganan" size="lg">
        {editing && (
          <div className="space-y-4 text-xs">
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block sm:col-span-2">
                <span className="font-semibold">Nama Paket</span>
                <input
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="font-semibold">Deskripsi</span>
                <input
                  value={editing.description || ''}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Harga Normal (IDR)</span>
                <input
                  type="number"
                  value={editing.price}
                  onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Harga Promo (Opsional)</span>
                <input
                  type="number"
                  value={editing.promoPrice ?? ''}
                  onChange={(e) => setEditing({ ...editing, promoPrice: e.target.value ? Number(e.target.value) : null })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Durasi (Hari)</span>
                <input
                  type="number"
                  value={editing.durationDays}
                  onChange={(e) => setEditing({ ...editing, durationDays: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Masa Trial (Hari)</span>
                <input
                  type="number"
                  value={editing.trialDays ?? 0}
                  onChange={(e) => setEditing({ ...editing, trialDays: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Maks. Proyek (-1 = Tanpa Batas)</span>
                <input
                  type="number"
                  value={editing.maxProjects ?? 10}
                  onChange={(e) => setEditing({ ...editing, maxProjects: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Maks. Dokumen RAB (-1 = Tanpa Batas)</span>
                <input
                  type="number"
                  value={editing.maxRabDocs ?? 30}
                  onChange={(e) => setEditing({ ...editing, maxRabDocs: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Kuota AI WBS</span>
                <input
                  type="number"
                  value={editing.aiAllowance ?? 0}
                  onChange={(e) => setEditing({ ...editing, aiAllowance: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(editing.allowPdfExport)} onChange={(e) => setEditing({ ...editing, allowPdfExport: e.target.checked })} />
                <span>Izinkan Ekspor PDF</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(editing.allowExcelExport)} onChange={(e) => setEditing({ ...editing, allowExcelExport: e.target.checked })} />
                <span>Izinkan Ekspor Excel</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(editing.recommended)} onChange={(e) => setEditing({ ...editing, recommended: e.target.checked })} />
                <span>Label Rekomendasi</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={editing.active} onChange={(e) => setEditing({ ...editing, active: e.target.checked })} />
                <span>Aktif</span>
              </label>
            </div>

            <label className="block">
              <span className="font-semibold">Daftar Fitur (satu baris per fitur)</span>
              <textarea
                rows={4}
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
              />
            </label>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
              <Button variant="secondary" onClick={() => setEditing(null)}>Batal</Button>
              <Button variant="primary" onClick={handleSave}>Simpan Paket</Button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
