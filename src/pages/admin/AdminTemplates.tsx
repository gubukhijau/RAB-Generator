import { useEffect, useState } from 'react';
import { Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { generateId } from '../../calculations/format';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import {
  deleteProjectTemplate,
  listProjectCategories,
  listProjectTemplates,
  saveProjectTemplate,
} from '../../services/cloudService';
import type { ProjectCategory, ProjectTemplate, TemplateStatus } from '../../types';

const AVAILABLE_FORMULAS = [
  { key: 'perimeterFootprint', label: 'Keliling Tapak + Bouwplank' },
  { key: 'foundationExcavationVolume', label: 'Volume Galian Pondasi' },
  { key: 'foundationConcreteVolume', label: 'Volume Pasangan Pondasi' },
  { key: 'sandUnderFloorVolume', label: 'Urugan Pasir (Tapak × 0.05m)' },
  { key: 'manualRequiredConcrete', label: 'Beton Struktur (Wajib Verifikasi)' },
  { key: 'manualRequiredRebar', label: 'Pembesian Struktur (Wajib Verifikasi)' },
  { key: 'wallAreaNet', label: 'Luas Dinding Bersih - Bukaan' },
  { key: 'wallPlasterAreaTwoSides', label: 'Plester/Cat Dinding 2 Sisi' },
  { key: 'roofAreaSloped', label: 'Luas Atap Miring Aktual' },
  { key: 'totalBuildingArea', label: 'Total Luas Bangunan' },
  { key: 'estimatedDoorsCount', label: 'Estimasi Jumlah Pintu' },
  { key: 'estimatedWindowsCount', label: 'Estimasi Jumlah Jendela' },
  { key: 'bathroomsCount', label: 'Jumlah Kamar Mandi' },
  { key: 'plumbingLengthEstimate', label: 'Estimasi Panjang Plumbing' },
  { key: 'electricalPointsEstimate', label: 'Estimasi Titik Elektrikal' },
];

export function AdminTemplates() {
  const { notify } = useToast();
  const [templates, setTemplates] = useState<ProjectTemplate[]>([]);
  const [categories, setCategories] = useState<ProjectCategory[]>([]);
  const [editing, setEditing] = useState<ProjectTemplate | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const [t, c] = await Promise.all([listProjectTemplates(100), listProjectCategories(50)]);
      setTemplates(t);
      setCategories(c);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memuat template.', 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openAdd = () => {
    setEditing({
      id: generateId('tpl'),
      code: 'TPL-NEW',
      name: '',
      categoryId: categories[0]?.id || 'rumah-tinggal',
      description: '',
      status: 'draft',
      version: 1,
      groups: [
        {
          id: generateId('grp'),
          code: 'A',
          name: 'A. Pekerjaan Persiapan',
          items: [
            {
              id: generateId('ti'),
              code: 'A.1',
              name: 'Pengukuran & Bouwplank',
              unit: 'm¹',
              formula: 'perimeterFootprint',
              ahspCode: 'A.2.2.1.4',
            },
          ],
        },
      ],
      updatedAt: new Date().toISOString(),
    });
  };

  const duplicateTemplate = async (tpl: ProjectTemplate) => {
    const copy: ProjectTemplate = {
      ...tpl,
      id: generateId('tpl'),
      code: `${tpl.code}-COPY`,
      name: `${tpl.name} (Salinan)`,
      status: 'draft',
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    await saveProjectTemplate(copy);
    notify('Template berhasil diduplikasi.', 'success');
    await load();
  };

  const handleSave = async () => {
    if (!editing || !editing.name.trim()) {
      notify('Nama template wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveProjectTemplate({ ...editing, version: editing.version + 1 });
      notify('Template proyek tersimpan.', 'success');
      setEditing(null);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan template.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const addGroup = () => {
    if (!editing) return;
    const nextChar = String.fromCharCode(65 + editing.groups.length);
    setEditing({
      ...editing,
      groups: [
        ...editing.groups,
        { id: generateId('grp'), code: nextChar, name: `${nextChar}. Kelompok Pekerjaan Baru`, items: [] },
      ],
    });
  };

  const addItemToGroup = (groupIdx: number) => {
    if (!editing) return;
    const nextGroups = editing.groups.map((g, idx) => {
      if (idx !== groupIdx) return g;
      return {
        ...g,
        items: [
          ...g.items,
          {
            id: generateId('ti'),
            code: `${g.code}.${g.items.length + 1}`,
            name: 'Item Pekerjaan Baru',
            unit: 'm²',
            formula: 'totalBuildingArea',
            ahspCode: '',
          },
        ],
      };
    });
    setEditing({ ...editing, groups: nextGroups });
  };

  return (
    <DashboardLayout
      mode="admin"
      title="Template RAB"
      breadcrumb="Admin / Template RAB"
      actions={
        <Button variant="primary" size="sm" onClick={openAdd}>
          <Plus className="w-3.5 h-3.5" />
          <span>Buat Template</span>
        </Button>
      }
    >
      <div className="grid md:grid-cols-2 gap-5">
        {templates.map((t) => (
          <div key={t.id} className="bg-white border border-[#E5E7EB] rounded-xl p-5 flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono text-[#5F6368]">
                  {t.code} · v{t.version} · {t.status.toUpperCase()}
                </div>
                <h2 className="text-base font-bold text-[#202124] mt-1">{t.name}</h2>
              </div>
            </div>
            <p className="text-xs text-[#5F6368] mt-2 flex-1">{t.description}</p>
            <div className="text-xs text-[#5F6368] mt-3 pt-3 border-t border-[#E5E7EB]">
              {t.groups.length} kelompok pekerjaan · {t.groups.reduce((s, g) => s + g.items.length, 0)} item rumus
            </div>
            <div className="flex gap-2 mt-4">
              <Button variant="secondary" size="sm" className="flex-1" onClick={() => setEditing(JSON.parse(JSON.stringify(t)))}>
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={() => duplicateTemplate(t)}>
                <Copy className="w-3.5 h-3.5" />
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={async () => {
                  await deleteProjectTemplate(t.id);
                  notify('Template dihapus.', 'success');
                  await load();
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        ))}
        {templates.length === 0 && (
          <div className="col-span-full bg-[#F4F5F6] border border-[#E5E7EB] rounded-xl p-10 text-center text-sm text-[#5F6368]">
            Belum ada template RAB tersimpan di Firestore.
          </div>
        )}
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Editor Template: ${editing.name || 'Baru'}` : ''}
        maxWidth="max-w-4xl"
      >
        {editing && (
          <div className="space-y-4 text-xs">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="block">
                <span className="font-semibold">Kode</span>
                <input
                  value={editing.code}
                  onChange={(e) => setEditing({ ...editing, code: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="font-semibold">Nama Template</span>
                <input
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Status</span>
                <select
                  value={editing.status}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value as TemplateStatus })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
              <label className="block sm:col-span-2">
                <span className="font-semibold">Kategori Proyek</span>
                <select
                  value={editing.categoryId}
                  onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                  {categories.length === 0 && <option value="rumah-tinggal">Rumah Tinggal</option>}
                </select>
              </label>
              <label className="block sm:col-span-2">
                <span className="font-semibold">Deskripsi</span>
                <input
                  value={editing.description || ''}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                />
              </label>
            </div>

            <div className="pt-3 border-t border-[#E5E7EB] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-[#202124]">Kelompok Pekerjaan &amp; Formula</h3>
                <Button variant="secondary" size="sm" onClick={addGroup}>+ Kelompok</Button>
              </div>
              {editing.groups.map((grp, gIdx) => (
                <div key={grp.id} className="border border-[#E5E7EB] rounded-lg p-3 space-y-2 bg-[#F9FAFB]">
                  <div className="flex items-center gap-2">
                    <input
                      value={grp.name}
                      onChange={(e) => {
                        const next = editing.groups.map((g, idx) =>
                          idx === gIdx ? { ...g, name: e.target.value } : g
                        );
                        setEditing({ ...editing, groups: next });
                      }}
                      className="flex-1 px-2.5 py-1.5 bg-white border border-[#E5E7EB] rounded font-semibold"
                    />
                    <Button variant="secondary" size="sm" onClick={() => addItemToGroup(gIdx)}>+ Item</Button>
                  </div>
                  {grp.items.map((item, iIdx) => (
                    <div key={item.id} className="grid sm:grid-cols-12 gap-2 items-center bg-white p-2 rounded border border-[#E5E7EB]">
                      <input
                        value={item.name}
                        onChange={(e) => {
                          const next = editing.groups.map((g, gi) =>
                            gi !== gIdx
                              ? g
                              : { ...g, items: g.items.map((it, ii) => (ii === iIdx ? { ...it, name: e.target.value } : it)) }
                          );
                          setEditing({ ...editing, groups: next });
                        }}
                        className="sm:col-span-4 px-2 py-1 border border-[#E5E7EB] rounded"
                        placeholder="Nama pekerjaan"
                      />
                      <select
                        value={item.formula}
                        onChange={(e) => {
                          const next = editing.groups.map((g, gi) =>
                            gi !== gIdx
                              ? g
                              : { ...g, items: g.items.map((it, ii) => (ii === iIdx ? { ...it, formula: e.target.value } : it)) }
                          );
                          setEditing({ ...editing, groups: next });
                        }}
                        className="sm:col-span-4 px-2 py-1 border border-[#E5E7EB] rounded"
                      >
                        {AVAILABLE_FORMULAS.map((f) => (
                          <option key={f.key} value={f.key}>{f.label}</option>
                        ))}
                      </select>
                      <input
                        value={item.ahspCode || ''}
                        onChange={(e) => {
                          const next = editing.groups.map((g, gi) =>
                            gi !== gIdx
                              ? g
                              : { ...g, items: g.items.map((it, ii) => (ii === iIdx ? { ...it, ahspCode: e.target.value } : it)) }
                          );
                          setEditing({ ...editing, groups: next });
                        }}
                        className="sm:col-span-2 px-2 py-1 border border-[#E5E7EB] rounded font-mono"
                        placeholder="Kode AHSP"
                      />
                      <input
                        value={item.unit}
                        onChange={(e) => {
                          const next = editing.groups.map((g, gi) =>
                            gi !== gIdx
                              ? g
                              : { ...g, items: g.items.map((it, ii) => (ii === iIdx ? { ...it, unit: e.target.value } : it)) }
                          );
                          setEditing({ ...editing, groups: next });
                        }}
                        className="sm:col-span-1 px-2 py-1 border border-[#E5E7EB] rounded text-center"
                      />
                      <button
                        onClick={() => {
                          const next = editing.groups.map((g, gi) =>
                            gi !== gIdx ? g : { ...g, items: g.items.filter((_, ii) => ii !== iIdx) }
                          );
                          setEditing({ ...editing, groups: next });
                        }}
                        className="sm:col-span-1 text-[#DC2626] flex justify-center cursor-pointer"
                        aria-label="Hapus item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
              <Button variant="secondary" onClick={() => setEditing(null)}>Batal</Button>
              <Button variant="primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan Template'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
