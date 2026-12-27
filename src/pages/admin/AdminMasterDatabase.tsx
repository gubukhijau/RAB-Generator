import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { computeAhspUnitPrice } from '../../calculations/rabEngine';
import { formatIDR, generateId } from '../../calculations/format';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { COMMON_UNITS, WORK_GROUPS_ORDER } from '../../config/constants';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import {
  deleteMasterAhsp,
  deleteMasterResource,
  listMasterAhsp,
  listMasterResources,
  saveMasterAhsp,
  saveMasterResource,
} from '../../services/cloudService';
import {
  exportMasterResourcesToExcel,
  parseMasterResourcesFromExcel,
} from '../../services/masterExcelService';
import type { AhspComponent, MasterAhsp, MasterResource, ResourceType } from '../../types';

export function AdminResourceDatabase({ type }: { type: ResourceType }) {
  const { notify } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const collectionName = type === 'material' ? 'materials' : type === 'labor' ? 'labor' : 'equipment';
  const label =
    type === 'material' ? 'Database Material' : type === 'labor' ? 'Database Tenaga Kerja' : 'Database Peralatan';

  const [rows, setRows] = useState<MasterResource[]>([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<MasterResource | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      setRows(await listMasterResources(collectionName, 300));
    } catch (err) {
      notify(err instanceof Error ? err.message : `Gagal memuat ${label}.`, 'error');
    }
  };

  useEffect(() => {
    load();
  }, [collectionName]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(
      (r) =>
        !q ||
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
    );
  }, [rows, search]);

  const openAdd = () => {
    setEditing({
      id: generateId(type),
      code: '',
      name: '',
      category: type === 'material' ? 'Umum' : type === 'labor' ? 'Tenaga Kerja' : 'Alat Bantu',
      unit: type === 'labor' ? 'OH' : 'unit',
      price: 0,
      source: 'Input Admin',
      version: 1,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSave = async () => {
    if (!editing || !editing.code.trim() || !editing.name.trim()) {
      notify('Kode dan nama wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveMasterResource(collectionName, {
        ...editing,
        code: editing.code.trim(),
        name: editing.name.trim(),
        version: editing.id.startsWith(`${type}-`) ? editing.version : editing.version + 1,
      });
      notify(`${label} diperbarui.`, 'success');
      setEditing(null);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan data.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: MasterResource) => {
    try {
      await deleteMasterResource(collectionName, row.id);
      notify(`${row.name} dihapus.`, 'success');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menghapus data.', 'error');
    }
  };

  const handleExport = async () => {
    await exportMasterResourcesToExcel(rows, label, `${collectionName}_master.xlsx`);
    notify('File Excel master berhasil diunduh.', 'success');
  };

  const handleImport = async (file: File) => {
    try {
      const items = await parseMasterResourcesFromExcel(file);
      for (const item of items) {
        await saveMasterResource(collectionName, item);
      }
      notify(`${items.length} baris berhasil diimpor dari Excel.`, 'success');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal mengimpor Excel.', 'error');
    }
  };

  return (
    <DashboardLayout
      mode="admin"
      title={label}
      breadcrumb={`Admin / ${label}`}
      actions={
        <>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImport(f);
              e.target.value = '';
            }}
          />
          <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
            <Upload className="w-3.5 h-3.5" />
            <span>Impor Excel</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExport}>
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Excel</span>
          </Button>
          <Button variant="primary" size="sm" onClick={openAdd}>
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Item</span>
          </Button>
        </>
      }
    >
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-sm w-full">
          <Search className="w-4 h-4 text-[#5F6368] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode, nama, atau kategori..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-[#E5E7EB] rounded-lg"
          />
        </div>
        <div className="text-xs text-[#5F6368]">
          {filtered.length} item · Perubahan tidak menimpa data kustom lokal pelanggan.
        </div>
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F4F5F6] border-b border-[#E5E7EB] text-[#5F6368]">
                <th className="text-left px-4 py-2.5 font-semibold">Kode</th>
                <th className="text-left px-4 py-2.5 font-semibold">Nama Item</th>
                <th className="text-left px-4 py-2.5 font-semibold">Kategori</th>
                <th className="text-center px-4 py-2.5 font-semibold">Satuan</th>
                <th className="text-right px-4 py-2.5 font-semibold">Harga Satuan</th>
                <th className="text-center px-4 py-2.5 font-semibold">Versi</th>
                <th className="text-right px-4 py-2.5 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-[#F9FAFB]">
                  <td className="px-4 py-2.5 font-mono">{r.code}</td>
                  <td className="px-4 py-2.5 font-medium text-[#202124]">
                    <div>{r.name}</div>
                    {r.source && <div className="text-[11px] text-[#5F6368]">{r.source}</div>}
                  </td>
                  <td className="px-4 py-2.5 text-[#5F6368]">{r.category}</td>
                  <td className="px-4 py-2.5 text-center">{r.unit}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">
                    {formatIDR(r.price)}
                  </td>
                  <td className="px-4 py-2.5 text-center font-mono">v{r.version}</td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex gap-1.5">
                      <Button variant="secondary" size="sm" onClick={() => setEditing({ ...r })}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="danger" size="sm" onClick={() => handleDelete(r)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#5F6368]">
                    Belum ada data pada {label}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `${editing.code || 'Item Baru'} — ${label}` : ''}
      >
        {editing && (
          <div className="space-y-4 text-xs">
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="font-semibold">Kode</span>
                <input
                  value={editing.code}
                  onChange={(e) => setEditing({ ...editing, code: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Kategori</span>
                <input
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="font-semibold">Nama Item</span>
                <input
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Satuan</span>
                <input
                  list="units-list"
                  value={editing.unit}
                  onChange={(e) => setEditing({ ...editing, unit: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                />
                <datalist id="units-list">
                  {COMMON_UNITS.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
              </label>
              <label className="block">
                <span className="font-semibold">Harga Satuan (IDR)</span>
                <input
                  type="number"
                  min={0}
                  value={editing.price}
                  onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="font-semibold">Sumber Harga</span>
                <input
                  value={editing.source || ''}
                  onChange={(e) => setEditing({ ...editing, source: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
              <Button variant="secondary" onClick={() => setEditing(null)}>Batal</Button>
              <Button variant="primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}

export function AdminAhspDatabase() {
  const { notify } = useToast();
  const [rows, setRows] = useState<MasterAhsp[]>([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<MasterAhsp | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      setRows(await listMasterAhsp(200));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memuat database AHSP.', 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter(
      (r) =>
        !q ||
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
    );
  }, [rows, search]);

  const openAdd = () => {
    setEditing({
      id: generateId('ahsp'),
      code: '',
      name: '',
      category: WORK_GROUPS_ORDER[0],
      unit: 'm²',
      description: '',
      components: [],
      version: 1,
      updatedAt: new Date().toISOString(),
    });
  };

  const addComponent = (resourceType: ResourceType) => {
    if (!editing) return;
    const comp: AhspComponent = {
      resourceType,
      resourceId: generateId('cmp'),
      code: resourceType === 'material' ? 'M-NEW' : resourceType === 'labor' ? 'T-NEW' : 'E-NEW',
      name: '',
      unit: resourceType === 'labor' ? 'OH' : 'unit',
      coefficient: 1,
      unitPrice: 0,
    };
    setEditing({ ...editing, components: [...editing.components, comp] });
  };

  const updateComponent = (idx: number, patch: Partial<AhspComponent>) => {
    if (!editing) return;
    const next = editing.components.map((c, i) => (i === idx ? { ...c, ...patch } : c));
    setEditing({ ...editing, components: next });
  };

  const removeComponent = (idx: number) => {
    if (!editing) return;
    setEditing({ ...editing, components: editing.components.filter((_, i) => i !== idx) });
  };

  const handleSave = async () => {
    if (!editing || !editing.code.trim() || !editing.name.trim()) {
      notify('Kode dan nama analisa AHSP wajib diisi.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveMasterAhsp({ ...editing, version: editing.version + 1 });
      notify('Analisa AHSP disimpan.', 'success');
      setEditing(null);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan AHSP.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: MasterAhsp) => {
    try {
      await deleteMasterAhsp(row.id);
      notify(`AHSP ${row.code} dihapus.`, 'success');
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menghapus AHSP.', 'error');
    }
  };

  return (
    <DashboardLayout
      mode="admin"
      title="Database AHSP"
      breadcrumb="Admin / Database AHSP"
      actions={
        <Button variant="primary" size="sm" onClick={openAdd}>
          <Plus className="w-3.5 h-3.5" />
          <span>Tambah AHSP</span>
        </Button>
      }
    >
      <div className="mb-4 relative max-w-sm">
        <Search className="w-4 h-4 text-[#5F6368] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari kode atau uraian AHSP..."
          className="w-full pl-9 pr-3 py-2 text-sm border border-[#E5E7EB] rounded-lg"
        />
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F4F5F6] border-b border-[#E5E7EB] text-[#5F6368]">
                <th className="text-left px-4 py-2.5 font-semibold">Kode</th>
                <th className="text-left px-4 py-2.5 font-semibold">Uraian Analisa Pekerjaan</th>
                <th className="text-left px-4 py-2.5 font-semibold">Kelompok</th>
                <th className="text-center px-4 py-2.5 font-semibold">Sat.</th>
                <th className="text-center px-4 py-2.5 font-semibold">Komp.</th>
                <th className="text-right px-4 py-2.5 font-semibold">Harga Satuan</th>
                <th className="text-right px-4 py-2.5 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-[#F9FAFB]">
                  <td className="px-4 py-2.5 font-mono">{row.code}</td>
                  <td className="px-4 py-2.5 font-medium text-[#202124]">{row.name}</td>
                  <td className="px-4 py-2.5 text-[#5F6368]">{row.category}</td>
                  <td className="px-4 py-2.5 text-center">{row.unit}</td>
                  <td className="px-4 py-2.5 text-center font-mono">{row.components.length}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">
                    {formatIDR(computeAhspUnitPrice(row.components))}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex gap-1.5">
                      <Button variant="secondary" size="sm" onClick={() => setEditing({ ...row, components: row.components.map((c) => ({ ...c })) })}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="danger" size="sm" onClick={() => handleDelete(row)}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#5F6368]">
                    Belum ada analisa AHSP.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing ? `Editor AHSP: ${editing.code || 'Baru'}` : ''}
        maxWidth="max-w-4xl"
      >
        {editing && (
          <div className="space-y-4 text-xs">
            <div className="grid sm:grid-cols-3 gap-3">
              <label className="block">
                <span className="font-semibold">Kode AHSP</span>
                <input
                  value={editing.code}
                  onChange={(e) => setEditing({ ...editing, code: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="font-semibold">Nama Analisa Pekerjaan</span>
                <input
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="font-semibold">Kelompok Pekerjaan</span>
                <select
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                >
                  {WORK_GROUPS_ORDER.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="font-semibold">Satuan</span>
                <input
                  value={editing.unit}
                  onChange={(e) => setEditing({ ...editing, unit: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                />
              </label>
            </div>

            <div className="pt-3 border-t border-[#E5E7EB]">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="font-bold text-[#202124]">Komponen Koefisien &amp; Harga</h3>
                <div className="flex gap-1.5">
                  <Button variant="secondary" size="sm" onClick={() => addComponent('material')}>+ Material</Button>
                  <Button variant="secondary" size="sm" onClick={() => addComponent('labor')}>+ Tenaga</Button>
                  <Button variant="secondary" size="sm" onClick={() => addComponent('equipment')}>+ Alat</Button>
                </div>
              </div>
              <div className="overflow-x-auto border border-[#E5E7EB] rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-[#F4F5F6] border-b border-[#E5E7EB]">
                    <tr>
                      <th className="px-2 py-2 text-left">Tipe</th>
                      <th className="px-2 py-2 text-left">Kode</th>
                      <th className="px-2 py-2 text-left">Nama</th>
                      <th className="px-2 py-2 text-right">Koef.</th>
                      <th className="px-2 py-2 text-left">Sat.</th>
                      <th className="px-2 py-2 text-right">Harga Sat.</th>
                      <th className="px-2 py-2 text-right">Jumlah</th>
                      <th className="px-2 py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {editing.components.map((c, idx) => (
                      <tr key={c.resourceId + idx}>
                        <td className="px-2 py-1.5 capitalize">{c.resourceType}</td>
                        <td className="px-2 py-1.5">
                          <input
                            value={c.code}
                            onChange={(e) => updateComponent(idx, { code: e.target.value })}
                            className="w-20 px-1.5 py-1 border border-[#E5E7EB] rounded font-mono"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            value={c.name}
                            onChange={(e) => updateComponent(idx, { name: e.target.value })}
                            className="w-44 px-1.5 py-1 border border-[#E5E7EB] rounded"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            step="0.001"
                            value={c.coefficient}
                            onChange={(e) => updateComponent(idx, { coefficient: Number(e.target.value) })}
                            className="w-20 px-1.5 py-1 border border-[#E5E7EB] rounded text-right font-mono"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            value={c.unit}
                            onChange={(e) => updateComponent(idx, { unit: e.target.value })}
                            className="w-14 px-1.5 py-1 border border-[#E5E7EB] rounded"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            type="number"
                            value={c.unitPrice}
                            onChange={(e) => updateComponent(idx, { unitPrice: Number(e.target.value) })}
                            className="w-24 px-1.5 py-1 border border-[#E5E7EB] rounded text-right font-mono"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums">
                          {formatIDR(c.coefficient * c.unitPrice)}
                        </td>
                        <td className="px-2 py-1.5">
                          <button onClick={() => removeComponent(idx)} className="text-[#DC2626] cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-3 flex justify-end items-center gap-3 font-mono">
                <span className="text-xs text-[#5F6368] font-sans">Harga Satuan AHSP:</span>
                <span className="text-base font-bold bg-[#B9F34A] px-3 py-1 rounded">
                  {formatIDR(computeAhspUnitPrice(editing.components))}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
              <Button variant="secondary" onClick={() => setEditing(null)}>Batal</Button>
              <Button variant="primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Menyimpan...' : 'Simpan AHSP'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
