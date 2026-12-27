import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Copy,
  FileDown,
  FileSpreadsheet,
  FolderPlus,
  Plus,
  Save,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { formatIDR, formatNumber, generateId } from '../../calculations/format';
import { computeAhspUnitPrice, recalculateRabSummary } from '../../calculations/rabEngine';
import { terbilangRupiah } from '../../calculations/terbilang';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { getCustomerDb, logLocalHistory } from '../../database/localDb';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { exportRabToExcel } from '../../services/excelService';
import { downloadRabPdf } from '../../services/pdfService';
import type { AhspComponent, RabDocument, RabGroup, RabItem, ResourceType } from '../../types';

export function RabEditorPage() {
  const { rabId = '' } = useParams();
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid || '';
  const { notify } = useToast();

  const [rab, setRab] = useState<RabDocument | null>(null);
  const [groups, setGroups] = useState<RabGroup[]>([]);
  const [items, setItems] = useState<RabItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [detailItem, setDetailItem] = useState<RabItem | null>(null);
  const [showCostModal, setShowCostModal] = useState(false);

  const load = useCallback(async () => {
    if (!uid || !rabId) return;
    setLoading(true);
    try {
      const local = getCustomerDb(uid);
      const docData = await local.rab_documents.get(rabId);
      if (!docData) {
        setRab(null);
        return;
      }
      const [g, it] = await Promise.all([
        local.rab_groups.where('rabId').equals(rabId).sortBy('sortOrder'),
        local.rab_items.where('rabId').equals(rabId).sortBy('sortOrder'),
      ]);
      setRab(docData);
      setGroups(g);
      setItems(it);
    } finally {
      setLoading(false);
    }
  }, [uid, rabId]);

  useEffect(() => {
    load();
  }, [load]);

  const summary = useMemo(() => {
    if (!rab) return null;
    return recalculateRabSummary(items, rab.costSettings, rab.roundingStep || 100);
  }, [items, rab]);

  const persist = async (nextRab: RabDocument, nextGroups: RabGroup[], nextItems: RabItem[]) => {
    if (!uid) return;
    setSaving(true);
    try {
      const local = getCustomerDb(uid);
      const recalculated = recalculateRabSummary(nextItems, nextRab.costSettings, nextRab.roundingStep || 100);
      const updatedDoc: RabDocument = {
        ...nextRab,
        ...recalculated,
        updatedAt: new Date().toISOString(),
      };
      await local.transaction('rw', [local.rab_documents, local.rab_groups, local.rab_items], async () => {
        await local.rab_documents.put(updatedDoc);
        await local.rab_groups.where('rabId').equals(updatedDoc.id).delete();
        await local.rab_items.where('rabId').equals(updatedDoc.id).delete();
        if (nextGroups.length) await local.rab_groups.bulkPut(nextGroups);
        if (nextItems.length) await local.rab_items.bulkPut(nextItems);
      });
      setRab(updatedDoc);
      await logLocalHistory(uid, {
        entityType: 'rab',
        entityId: updatedDoc.id,
        action: 'Simpan Perubahan RAB',
        summary: `${updatedDoc.title} · Total ${formatIDR(updatedDoc.roundedTotal)}`,
        snapshotTotal: updatedDoc.roundedTotal,
      });
      notify('Perubahan RAB disimpan ke database lokal.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan RAB.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const addGroup = () => {
    if (!rab) return;
    const nextChar = String.fromCharCode(65 + groups.length);
    const g: RabGroup = {
      id: generateId('grp'),
      rabId: rab.id,
      code: nextChar,
      name: `${nextChar}. Kelompok Pekerjaan Baru`,
      sortOrder: groups.length + 1,
    };
    setGroups((prev) => [...prev, g]);
  };

  const addItem = (groupId: string) => {
    if (!rab) return;
    const grp = groups.find((g) => g.id === groupId);
    const grpItems = items.filter((i) => i.groupId === groupId);
    const it: RabItem = {
      id: generateId('itm'),
      rabId: rab.id,
      groupId,
      code: `${grp?.code || 'X'}.${grpItems.length + 1}`,
      name: 'Item Pekerjaan Baru',
      volumeFormula: 'Input manual',
      volume: 1,
      unit: 'm²',
      ahspSource: 'manual',
      components: [],
      unitPrice: 0,
      totalPrice: 0,
      sortOrder: grpItems.length + 1,
    };
    setItems((prev) => [...prev, it]);
  };

  const updateItem = (itemId: string, patch: Partial<RabItem>) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const merged = { ...it, ...patch };
        merged.totalPrice = (Number(merged.volume) || 0) * (Number(merged.unitPrice) || 0);
        if (merged.volume > 0 && merged.unitPrice > 0) {
          merged.needsInput = false;
          merged.warningMessage = undefined;
        }
        return merged;
      })
    );
  };

  const duplicateItem = (item: RabItem) => {
    const copy: RabItem = {
      ...item,
      id: generateId('itm'),
      code: `${item.code}-copy`,
      name: `${item.name} (Salinan)`,
      sortOrder: item.sortOrder + 0.5,
      components: item.components.map((c) => ({ ...c })),
    };
    setItems((prev) => [...prev, copy]);
  };

  const saveItemToPersonalAhsp = async (item: RabItem) => {
    if (!uid) return;
    const local = getCustomerDb(uid);
    await local.ahsp_personal.put({
      id: generateId('pahsp'),
      code: item.ahspCode || item.code,
      name: item.name,
      category: groups.find((g) => g.id === item.groupId)?.name || 'Umum',
      unit: item.unit,
      description: item.description || 'Disalin dari editor RAB (Hybrid / Manual)',
      components:
        item.components.length > 0
          ? item.components
          : [
              {
                resourceType: 'material',
                resourceId: generateId('cmp'),
                code: 'M-MAN',
                name: item.name,
                unit: item.unit,
                coefficient: 1,
                unitPrice: item.unitPrice,
              },
            ],
      version: 1,
      sourceId: item.ahspCode,
      updatedAt: new Date().toISOString(),
    });
    notify(`"${item.name}" disalin ke Database Pribadi tanpa mengubah data pusat.`, 'success');
  };

  const handleDownloadPdf = () => {
    if (!rab || !summary) return;
    try {
      downloadRabPdf({ ...rab, ...summary }, groups, items);
      notify('Dokumen PDF A4 berhasil diunduh.', 'success');
    } catch (err) {
      console.error('Gagal mengunduh PDF:', err);
      notify(err instanceof Error ? `Gagal mengunduh PDF: ${err.message}` : 'Gagal mengunduh PDF.', 'error');
    }
  };

  const handleExportExcel = async () => {
    if (!rab || !summary) return;
    try {
      await exportRabToExcel({ ...rab, ...summary }, groups, items);
      notify('File ExcelJS 7 sheet berhasil diunduh.', 'success');
    } catch (err) {
      console.error('Gagal ekspor Excel:', err);
      notify(err instanceof Error ? `Gagal ekspor Excel: ${err.message}` : 'Gagal mengekspor file Excel.', 'error');
    }
  };

  if (loading) {
    return (
      <DashboardLayout mode="customer" title="Memuat RAB..." breadcrumb="Workspace / Editor RAB">
        <div className="p-8 text-sm text-[#5F6368]">Memuat dokumen dari database lokal...</div>
      </DashboardLayout>
    );
  }

  if (!rab || !summary) {
    return (
      <DashboardLayout mode="customer" title="RAB Tidak Ditemukan" breadcrumb="Workspace / Editor RAB">
        <div className="p-8 bg-[#F4F5F6] rounded-xl border border-[#E5E7EB] text-sm">
          Dokumen RAB tidak ditemukan pada penyimpanan lokal browser ini.
          <div className="mt-4">
            <Link to="/app/proyek"><Button variant="primary" size="sm">Kembali ke Proyek Saya</Button></Link>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      mode="customer"
      title={rab.title}
      breadcrumb={`Workspace / ${rab.documentNumber} · ${rab.calculationMethod.toUpperCase()}`}
      actions={
        <>
          <Button variant="secondary" size="sm" onClick={() => setShowCostModal(true)}>
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Biaya &amp; Pajak</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handleDownloadPdf}>
            <FileDown className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportExcel}>
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel</span>
          </Button>
          <Button variant="primary" size="sm" onClick={() => persist(rab, groups, items)} disabled={saving}>
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Menyimpan...' : 'Simpan'}</span>
          </Button>
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <Link to="/app/proyek" className="inline-flex items-center gap-1.5 text-[#5F6368] hover:text-[#202124]">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Proyek Saya</span>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {summary.warningsCount > 0 && (
            <span className="inline-flex items-center gap-1 text-[#92400E] font-semibold">
              <AlertTriangle className="w-3.5 h-3.5" />
              {summary.warningsCount} item memerlukan input/verifikasi
            </span>
          )}
          <Button variant="secondary" size="sm" onClick={addGroup}>
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Tambah Kelompok</span>
          </Button>
        </div>
      </div>

      {/* Main Editable Table */}
      <div className="space-y-4">
        {groups.map((grp) => {
          const grpItems = items
            .filter((i) => i.groupId === grp.id)
            .sort((a, b) => a.sortOrder - b.sortOrder);
          const grpTotal = grpItems.reduce((s, i) => s + i.totalPrice, 0);

          return (
            <div key={grp.id} className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
              <div className="px-4 py-3 bg-[#F4F5F6] border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
                <input
                  value={grp.name}
                  onChange={(e) =>
                    setGroups((prev) => prev.map((g) => (g.id === grp.id ? { ...g, name: e.target.value } : g)))
                  }
                  className="bg-transparent font-bold text-sm text-[#202124] focus:bg-white focus:px-2 rounded outline-none min-w-[240px]"
                />
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-bold tabular-nums text-[#202124]">
                    {formatIDR(grpTotal)}
                  </span>
                  <Button variant="secondary" size="sm" onClick={() => addItem(grp.id)}>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Item</span>
                  </Button>
                  <button
                    onClick={() => {
                      setGroups((prev) => prev.filter((g) => g.id !== grp.id));
                      setItems((prev) => prev.filter((i) => i.groupId !== grp.id));
                    }}
                    className="p-1.5 text-[#5F6368] hover:text-[#DC2626] cursor-pointer"
                    aria-label="Hapus kelompok"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-[#5F6368]">
                      <th className="px-3 py-2 text-left w-16">Kode</th>
                      <th className="px-3 py-2 text-left min-w-[260px]">Uraian Pekerjaan &amp; Rumus</th>
                      <th className="px-3 py-2 text-right w-24">Volume</th>
                      <th className="px-3 py-2 text-center w-16">Sat.</th>
                      <th className="px-3 py-2 text-right w-32">Harga Satuan</th>
                      <th className="px-3 py-2 text-right w-36">Jumlah Harga</th>
                      <th className="px-3 py-2 text-right w-28">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {grpItems.map((it) => (
                      <tr key={it.id} className={it.needsInput ? 'bg-[#FFFBEB]' : 'hover:bg-[#F9FAFB]'}>
                        <td className="px-3 py-2">
                          <input
                            value={it.code}
                            onChange={(e) => updateItem(it.id, { code: e.target.value })}
                            className="w-14 font-mono text-[11px] bg-transparent border border-transparent hover:border-[#E5E7EB] focus:bg-white focus:border-[#202124] rounded px-1 py-0.5"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            value={it.name}
                            onChange={(e) => updateItem(it.id, { name: e.target.value })}
                            className="w-full font-medium text-[#202124] bg-transparent border border-transparent hover:border-[#E5E7EB] focus:bg-white focus:border-[#202124] rounded px-1 py-0.5"
                          />
                          <div className="text-[11px] text-[#5F6368] px-1 mt-0.5">
                            {it.volumeFormula}
                            {it.ahspCode ? ` · Ref: ${it.ahspCode} (${it.ahspSource})` : ''}
                          </div>
                          {it.warningMessage && (
                            <div className="text-[11px] text-[#92400E] px-1 mt-0.5">
                              {it.warningMessage}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            step="0.01"
                            value={it.volume}
                            onChange={(e) => updateItem(it.id, { volume: Number(e.target.value) })}
                            className="w-20 text-right font-mono tabular-nums px-1.5 py-1 bg-white border border-[#E5E7EB] rounded"
                          />
                        </td>
                        <td className="px-3 py-2 text-center">
                          <input
                            value={it.unit}
                            onChange={(e) => updateItem(it.id, { unit: e.target.value })}
                            className="w-14 text-center px-1 py-1 bg-white border border-[#E5E7EB] rounded"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="number"
                            step="100"
                            value={it.unitPrice}
                            onChange={(e) => updateItem(it.id, { unitPrice: Number(e.target.value) })}
                            className="w-28 text-right font-mono tabular-nums px-1.5 py-1 bg-white border border-[#E5E7EB] rounded"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums font-semibold text-[#202124]">
                          {formatIDR(it.totalPrice)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => setDetailItem(JSON.parse(JSON.stringify(it)))}
                              className="p-1 text-[#5F6368] hover:text-[#202124] cursor-pointer"
                              title="Edit koefisien AHSP & catatan"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => saveItemToPersonalAhsp(it)}
                              className="p-1 text-[#5F6368] hover:text-[#202124] cursor-pointer"
                              title="Simpan ke Database Pribadi"
                            >
                              <Bookmark className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => duplicateItem(it)}
                              className="p-1 text-[#5F6368] hover:text-[#202124] cursor-pointer"
                              title="Duplikasi item"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                              className="p-1 text-[#5F6368] hover:text-[#DC2626] cursor-pointer"
                              title="Hapus item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Cost Summary */}
      <div className="mt-6 grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#F4F5F6] border border-[#E5E7EB] rounded-xl p-5 text-xs space-y-2">
          <div className="font-bold text-[#202124]">Terbilang (Dibulatkan)</div>
          <p className="italic text-[#202124] text-sm">{terbilangRupiah(summary.roundedTotal)}</p>
          <div className="text-[#5F6368] pt-2 border-t border-[#E5E7EB]">
            {items.length} item pekerjaan · {groups.length} kelompok · Pembulatan ke kelipatan Rp {formatNumber(rab.roundingStep || 100, 0)}
          </div>
        </div>
        <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-xl p-5 text-xs space-y-2 font-mono tabular-nums">
          <div className="flex justify-between"><span className="font-sans text-[#5F6368]">Biaya Langsung</span><span>{formatIDR(summary.directCost)}</span></div>
          {summary.overheadAmount > 0 && <div className="flex justify-between"><span className="font-sans text-[#5F6368]">Overhead</span><span>{formatIDR(summary.overheadAmount)}</span></div>}
          {summary.profitAmount > 0 && <div className="flex justify-between"><span className="font-sans text-[#5F6368]">Profit</span><span>{formatIDR(summary.profitAmount)}</span></div>}
          {summary.contingencyAmount > 0 && <div className="flex justify-between"><span className="font-sans text-[#5F6368]">Contingency</span><span>{formatIDR(summary.contingencyAmount)}</span></div>}
          {summary.transportationCost > 0 && <div className="flex justify-between"><span className="font-sans text-[#5F6368]">Transportasi</span><span>{formatIDR(summary.transportationCost)}</span></div>}
          {summary.administrationCost > 0 && <div className="flex justify-between"><span className="font-sans text-[#5F6368]">Administrasi</span><span>{formatIDR(summary.administrationCost)}</span></div>}
          {summary.additionalCost > 0 && <div className="flex justify-between"><span className="font-sans text-[#5F6368]">Biaya Tambahan</span><span>{formatIDR(summary.additionalCost)}</span></div>}
          {summary.discount > 0 && <div className="flex justify-between text-[#DC2626]"><span className="font-sans">Diskon</span><span>- {formatIDR(summary.discount)}</span></div>}
          <div className="flex justify-between pt-2 border-t border-[#E5E7EB]"><span className="font-sans text-[#5F6368]">Subtotal Sebelum Pajak</span><span>{formatIDR(summary.subtotalBeforeTax)}</span></div>
          {summary.taxAmount > 0 && <div className="flex justify-between"><span className="font-sans text-[#5F6368]">Pajak (PPN)</span><span>{formatIDR(summary.taxAmount)}</span></div>}
          <div className="flex justify-between items-center pt-2 border-t border-[#E5E7EB]">
            <span className="font-sans font-bold text-[#202124]">Total Dibulatkan</span>
            <span className="text-base font-bold bg-[#B9F34A] px-2.5 py-1 rounded">
              {formatIDR(summary.roundedTotal)}
            </span>
          </div>
        </div>
      </div>

      {/* AHSP Coefficient Detail Modal */}
      <Modal
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={detailItem ? `Analisa & Catatan: ${detailItem.name}` : ''}
        maxWidth="max-w-3xl"
      >
        {detailItem && (
          <div className="space-y-4 text-xs">
            <label className="block">
              <span className="font-semibold">Rumus / Keterangan Volume</span>
              <input
                value={detailItem.volumeFormula}
                onChange={(e) => setDetailItem({ ...detailItem, volumeFormula: e.target.value })}
                className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
              />
            </label>
            <label className="block">
              <span className="font-semibold">Catatan Item</span>
              <textarea
                rows={2}
                value={detailItem.notes || ''}
                onChange={(e) => setDetailItem({ ...detailItem, notes: e.target.value })}
                className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg"
              />
            </label>
            <div className="flex items-center justify-between pt-2 border-t border-[#E5E7EB]">
              <span className="font-bold">Komponen AHSP (Material / Tenaga / Alat)</span>
              <div className="flex gap-1.5">
                {(['material', 'labor', 'equipment'] as ResourceType[]).map((rt) => (
                  <Button
                    key={rt}
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setDetailItem({
                        ...detailItem,
                        components: [
                          ...detailItem.components,
                          {
                            resourceType: rt,
                            resourceId: generateId('c'),
                            code: rt === 'material' ? 'M' : rt === 'labor' ? 'T' : 'E',
                            name: '',
                            unit: rt === 'labor' ? 'OH' : 'unit',
                            coefficient: 1,
                            unitPrice: 0,
                          },
                        ],
                      })
                    }
                  >
                    + {rt}
                  </Button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto border border-[#E5E7EB] rounded-lg">
              <table className="w-full text-xs">
                <thead className="bg-[#F4F5F6]">
                  <tr>
                    <th className="px-2 py-1.5 text-left">Tipe</th>
                    <th className="px-2 py-1.5 text-left">Nama</th>
                    <th className="px-2 py-1.5 text-right">Koef.</th>
                    <th className="px-2 py-1.5 text-right">Harga Sat.</th>
                    <th className="px-2 py-1.5 text-right">Subtotal</th>
                    <th className="px-2 py-1.5"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {detailItem.components.map((c: AhspComponent, idx: number) => (
                    <tr key={c.resourceId + idx}>
                      <td className="px-2 py-1 capitalize">{c.resourceType}</td>
                      <td className="px-2 py-1">
                        <input value={c.name} onChange={(e) => setDetailItem({ ...detailItem, components: detailItem.components.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)) })} className="w-40 px-1.5 py-0.5 border border-[#E5E7EB] rounded" />
                      </td>
                      <td className="px-2 py-1">
                        <input type="number" step="0.001" value={c.coefficient} onChange={(e) => setDetailItem({ ...detailItem, components: detailItem.components.map((x, i) => (i === idx ? { ...x, coefficient: Number(e.target.value) } : x)) })} className="w-20 text-right font-mono px-1.5 py-0.5 border border-[#E5E7EB] rounded" />
                      </td>
                      <td className="px-2 py-1">
                        <input type="number" value={c.unitPrice} onChange={(e) => setDetailItem({ ...detailItem, components: detailItem.components.map((x, i) => (i === idx ? { ...x, unitPrice: Number(e.target.value) } : x)) })} className="w-24 text-right font-mono px-1.5 py-0.5 border border-[#E5E7EB] rounded" />
                      </td>
                      <td className="px-2 py-1 text-right font-mono">{formatIDR(c.coefficient * c.unitPrice)}</td>
                      <td className="px-2 py-1">
                        <button onClick={() => setDetailItem({ ...detailItem, components: detailItem.components.filter((_, i) => i !== idx) })} className="text-[#DC2626] cursor-pointer">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-between items-center pt-3 border-t border-[#E5E7EB]">
              <div className="font-mono">
                Harga Satuan Dihitung:{' '}
                <strong>
                  {formatIDR(
                    detailItem.components.length > 0
                      ? computeAhspUnitPrice(detailItem.components)
                      : detailItem.unitPrice
                  )}
                </strong>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setDetailItem(null)}>Batal</Button>
                <Button
                  variant="primary"
                  onClick={() => {
                    const nextUnitPrice =
                      detailItem.components.length > 0
                        ? computeAhspUnitPrice(detailItem.components)
                        : detailItem.unitPrice;
                    updateItem(detailItem.id, {
                      ...detailItem,
                      unitPrice: nextUnitPrice,
                      ahspSource: detailItem.components.length > 0 ? 'personal' : detailItem.ahspSource,
                    });
                    setDetailItem(null);
                  }}
                >
                  Terapkan ke Item
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Cost & Tax Modal */}
      <Modal
        open={showCostModal}
        onClose={() => setShowCostModal(false)}
        title="Pengaturan Biaya & Pajak Dokumen"
      >
        <div className="space-y-3 text-xs">
          {([
            ['overhead', 'Overhead (%)'],
            ['profit', 'Profit (%)'],
            ['contingency', 'Contingency (%)'],
            ['tax', 'Pajak / PPN (%)'],
          ] as const).map(([k, lbl]) => (
            <label key={k} className="flex items-center justify-between gap-4">
              <span className="font-semibold">{lbl}</span>
              <input
                type="number"
                min={0}
                step="0.5"
                value={rab.costSettings[k].value}
                onChange={(e) =>
                  setRab({
                    ...rab,
                    costSettings: {
                      ...rab.costSettings,
                      [k]: { ...rab.costSettings[k], value: Number(e.target.value) },
                    },
                  })
                }
                className="w-28 text-right font-mono px-2.5 py-1.5 border border-[#E5E7EB] rounded-lg"
              />
            </label>
          ))}
          <label className="flex items-center justify-between gap-4">
            <span className="font-semibold">Biaya Transportasi (Rp)</span>
            <input type="number" value={rab.costSettings.transportationCost} onChange={(e) => setRab({ ...rab, costSettings: { ...rab.costSettings, transportationCost: Number(e.target.value) } })} className="w-36 text-right font-mono px-2.5 py-1.5 border border-[#E5E7EB] rounded-lg" />
          </label>
          <label className="flex items-center justify-between gap-4">
            <span className="font-semibold">Biaya Administrasi (Rp)</span>
            <input type="number" value={rab.costSettings.administrationCost} onChange={(e) => setRab({ ...rab, costSettings: { ...rab.costSettings, administrationCost: Number(e.target.value) } })} className="w-36 text-right font-mono px-2.5 py-1.5 border border-[#E5E7EB] rounded-lg" />
          </label>
          <label className="flex items-center justify-between gap-4">
            <span className="font-semibold">Diskon (Rp)</span>
            <input type="number" value={rab.costSettings.discount} onChange={(e) => setRab({ ...rab, costSettings: { ...rab.costSettings, discount: Number(e.target.value) } })} className="w-36 text-right font-mono px-2.5 py-1.5 border border-[#E5E7EB] rounded-lg" />
          </label>
          <div className="flex justify-end pt-3 border-t border-[#E5E7EB]">
            <Button variant="primary" onClick={() => setShowCostModal(false)}>Selesai</Button>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
