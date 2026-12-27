import { useEffect, useState } from 'react';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { computeAhspUnitPrice } from '../../calculations/rabEngine';
import { formatIDR, generateId } from '../../calculations/format';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { getCustomerDb } from '../../database/localDb';
import {
  getReferenceAhsp,
  getReferenceEquipment,
  getReferenceLabor,
  getReferenceMaterials,
} from '../../database/seedCentralData';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { listMasterAhsp, listMasterResources } from '../../services/cloudService';
import type { MasterAhsp, MasterResource } from '../../types';

type Tab = 'materials' | 'labor' | 'equipment' | 'ahsp';

export function CustomerPersonalDb() {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid || '';
  const { notify } = useToast();
  const [tab, setTab] = useState<Tab>('materials');

  const [materials, setMaterials] = useState<MasterResource[]>([]);
  const [labor, setLabor] = useState<MasterResource[]>([]);
  const [equipment, setEquipment] = useState<MasterResource[]>([]);
  const [ahsp, setAhsp] = useState<MasterAhsp[]>([]);

  const [centralResources, setCentralResources] = useState<MasterResource[]>([]);
  const [centralAhsp, setCentralAhsp] = useState<MasterAhsp[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [draftRes, setDraftRes] = useState<MasterResource>({
    id: generateId('pm'),
    code: '',
    name: '',
    category: 'Pribadi',
    unit: 'unit',
    price: 0,
    version: 1,
    updatedAt: new Date().toISOString(),
  });

  const loadLocal = async () => {
    if (!uid) return;
    const local = getCustomerDb(uid);
    const [m, l, e, a] = await Promise.all([
      local.materials.toArray(),
      local.labor.toArray(),
      local.equipment.toArray(),
      local.ahsp_personal.toArray(),
    ]);
    setMaterials(m);
    setLabor(l);
    setEquipment(e);
    setAhsp(a);
  };

  useEffect(() => {
    loadLocal();
  }, [uid]);

  useEffect(() => {
    if (tab === 'ahsp') {
      listMasterAhsp(100)
        .then((res) => setCentralAhsp(res.length ? res : getReferenceAhsp()))
        .catch(() => setCentralAhsp(getReferenceAhsp()));
    } else {
      listMasterResources(tab, 100)
        .then((res) => {
          if (res.length) setCentralResources(res);
          else {
            setCentralResources(
              tab === 'materials'
                ? getReferenceMaterials()
                : tab === 'labor'
                ? getReferenceLabor()
                : getReferenceEquipment()
            );
          }
        })
        .catch(() => {
          setCentralResources(
            tab === 'materials'
              ? getReferenceMaterials()
              : tab === 'labor'
              ? getReferenceLabor()
              : getReferenceEquipment()
          );
        });
    }
  }, [tab]);

  const copyResourceToLocal = async (r: MasterResource) => {
    if (!uid || tab === 'ahsp') return;
    const local = getCustomerDb(uid);
    const table = tab === 'materials' ? local.materials : tab === 'labor' ? local.labor : local.equipment;
    await table.put({
      ...r,
      id: generateId('p'),
      sourceId: r.id,
      source: `Disalin dari Pusat (${r.code})`,
      updatedAt: new Date().toISOString(),
    });
    notify(`"${r.name}" disalin ke database pribadi.`, 'success');
    await loadLocal();
  };

  const copyAhspToLocal = async (a: MasterAhsp) => {
    if (!uid) return;
    const local = getCustomerDb(uid);
    await local.ahsp_personal.put({
      ...a,
      id: generateId('pahsp'),
      sourceId: a.id,
      sourceVersion: a.version,
      components: a.components.map((c) => ({ ...c })),
      updatedAt: new Date().toISOString(),
    });
    notify(`AHSP ${a.code} disalin ke database pribadi (siap dimodifikasi Hybrid).`, 'success');
    await loadLocal();
  };

  const saveManualResource = async () => {
    if (!uid || tab === 'ahsp' || !draftRes.name.trim()) return;
    const local = getCustomerDb(uid);
    const table = tab === 'materials' ? local.materials : tab === 'labor' ? local.labor : local.equipment;
    await table.put({
      ...draftRes,
      id: generateId('pm'),
      code: draftRes.code || `P-${Date.now().toString().slice(-4)}`,
      updatedAt: new Date().toISOString(),
    });
    notify('Item pribadi disimpan lokal.', 'success');
    setShowAdd(false);
    await loadLocal();
  };

  const activeLocalRes = tab === 'materials' ? materials : tab === 'labor' ? labor : equipment;

  return (
    <DashboardLayout
      mode="customer"
      title="Database Saya (Lokal)"
      breadcrumb="Workspace / Database Pribadi"
      actions={
        tab !== 'ahsp' ? (
          <Button variant="primary" size="sm" onClick={() => setShowAdd(true)}>
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Manual</span>
          </Button>
        ) : undefined
      }
    >
      <div className="mb-5 flex flex-wrap gap-1 p-1 bg-[#F4F5F6] rounded-lg w-fit">
        {([
          ['materials', 'Material'],
          ['labor', 'Tenaga Kerja'],
          ['equipment', 'Peralatan'],
          ['ahsp', 'AHSP Hybrid'],
        ] as [Tab, string][]).map(([k, lbl]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === k ? 'bg-white text-[#202124] font-semibold' : 'text-[#5F6368]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Personal Local Table */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E5E7EB] bg-[#F4F5F6]">
            <h2 className="text-xs font-bold text-[#202124]">Tersimpan di Database Pribadi Anda</h2>
          </div>
          <div className="overflow-x-auto">
            {tab !== 'ahsp' ? (
              <table className="w-full text-xs">
                <tbody className="divide-y divide-[#E5E7EB]">
                  {activeLocalRes.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2.5 font-mono text-[11px]">{r.code}</td>
                      <td className="px-4 py-2.5 font-medium">{r.name}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatIDR(r.price)}/{r.unit}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          onClick={async () => {
                            const local = getCustomerDb(uid);
                            const t = tab === 'materials' ? local.materials : tab === 'labor' ? local.labor : local.equipment;
                            await t.delete(r.id);
                            await loadLocal();
                          }}
                          className="text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {activeLocalRes.length === 0 && (
                    <tr><td colSpan={4} className="px-4 py-8 text-center text-[#5F6368]">Kosong — salin dari referensi pusat atau tambah manual.</td></tr>
                  )}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-xs">
                <tbody className="divide-y divide-[#E5E7EB]">
                  {ahsp.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-2.5 font-mono text-[11px]">{a.code}</td>
                      <td className="px-4 py-2.5 font-medium">{a.name}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatIDR(computeAhspUnitPrice(a.components))}/{a.unit}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          onClick={async () => {
                            await getCustomerDb(uid).ahsp_personal.delete(a.id);
                            await loadLocal();
                          }}
                          className="text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {ahsp.length === 0 && (
                    <tr><td colSpan={4} className="px-4 py-8 text-center text-[#5F6368]">Salin analisa AHSP dari daftar referensi pusat di sebelah kanan.</td></tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Central Reference Table (read-only copy source) */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E5E7EB] bg-[#F4F5F6]">
            <h2 className="text-xs font-bold text-[#202124]">Referensi Pusat (Salin Tanpa Mengubah Data Asli)</h2>
          </div>
          <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
            {tab !== 'ahsp' ? (
              <table className="w-full text-xs">
                <tbody className="divide-y divide-[#E5E7EB]">
                  {centralResources.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2.5 font-mono text-[11px]">{r.code}</td>
                      <td className="px-4 py-2.5">{r.name}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatIDR(r.price)}</td>
                      <td className="px-4 py-2.5 text-right">
                        <Button variant="secondary" size="sm" onClick={() => copyResourceToLocal(r)}>
                          <Copy className="w-3 h-3" />
                          <span>Salin</span>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-xs">
                <tbody className="divide-y divide-[#E5E7EB]">
                  {centralAhsp.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-2.5 font-mono text-[11px]">{a.code}</td>
                      <td className="px-4 py-2.5">{a.name}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatIDR(computeAhspUnitPrice(a.components))}</td>
                      <td className="px-4 py-2.5 text-right">
                        <Button variant="secondary" size="sm" onClick={() => copyAhspToLocal(a)}>
                          <Copy className="w-3 h-3" />
                          <span>Salin</span>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Tambah Item Pribadi (Lokal)">
        <div className="space-y-3 text-xs">
          <label className="block">
            <span className="font-semibold">Kode</span>
            <input value={draftRes.code} onChange={(e) => setDraftRes({ ...draftRes, code: e.target.value })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono" />
          </label>
          <label className="block">
            <span className="font-semibold">Nama Item</span>
            <input value={draftRes.name} onChange={(e) => setDraftRes({ ...draftRes, name: e.target.value })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="font-semibold">Satuan</span>
              <input value={draftRes.unit} onChange={(e) => setDraftRes({ ...draftRes, unit: e.target.value })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm" />
            </label>
            <label className="block">
              <span className="font-semibold">Harga Satuan (Rp)</span>
              <input type="number" min={0} value={draftRes.price} onChange={(e) => setDraftRes({ ...draftRes, price: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono" />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
            <Button variant="secondary" onClick={() => setShowAdd(false)}>Batal</Button>
            <Button variant="primary" onClick={saveManualResource}>Simpan Lokal</Button>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
