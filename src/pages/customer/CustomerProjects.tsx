import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Copy, Plus, Search, Trash2 } from 'lucide-react';
import { formatDateID, formatIDR, generateDocumentNumber, generateId } from '../../calculations/format';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { getCustomerDb, logLocalHistory } from '../../database/localDb';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import type { RabDocument, RabProject } from '../../types';

export function CustomerProjects() {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid || '';
  const { notify } = useToast();
  const [projects, setProjects] = useState<RabProject[]>([]);
  const [rabs, setRabs] = useState<RabDocument[]>([]);
  const [search, setSearch] = useState('');

  const load = async () => {
    if (!uid) return;
    const local = getCustomerDb(uid);
    const [p, r] = await Promise.all([
      local.projects.orderBy('updatedAt').reverse().toArray(),
      local.rab_documents.toArray(),
    ]);
    setProjects(p);
    setRabs(r);
  };

  useEffect(() => {
    load();
  }, [uid]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q)
    );
  }, [projects, search]);

  const duplicateProject = async (p: RabProject) => {
    if (!uid) return;
    const local = getCustomerDb(uid);
    const now = new Date().toISOString();
    const newProjectId = generateId('prj');
    const sourceRab = rabs.find((r) => r.id === p.latestRabId || r.projectId === p.id);
    let newRabId: string | undefined;

    if (sourceRab) {
      newRabId = generateId('rab');
      const [grps, itms] = await Promise.all([
        local.rab_groups.where('rabId').equals(sourceRab.id).toArray(),
        local.rab_items.where('rabId').equals(sourceRab.id).toArray(),
      ]);
      const grpMap = new Map<string, string>();
      const nextGrps = grps.map((g) => {
        const gid = generateId('grp');
        grpMap.set(g.id, gid);
        return { ...g, id: gid, rabId: newRabId! };
      });
      const nextItms = itms.map((i) => ({
        ...i,
        id: generateId('itm'),
        rabId: newRabId!,
        groupId: grpMap.get(i.groupId) || i.groupId,
      }));
      await local.rab_documents.put({
        ...sourceRab,
        id: newRabId,
        projectId: newProjectId,
        title: `${sourceRab.title} (Salinan)`,
        documentNumber: generateDocumentNumber('RAB/{YEAR}/{MONTH}/{SEQ}', rabs.length + 1),
        createdAt: now,
        updatedAt: now,
      });
      await local.rab_groups.bulkPut(nextGrps);
      await local.rab_items.bulkPut(nextItms);
    }

    await local.projects.put({
      ...p,
      id: newProjectId,
      name: `${p.name} (Salinan)`,
      latestRabId: newRabId,
      createdAt: now,
      updatedAt: now,
    });
    await logLocalHistory(uid, {
      entityType: 'project',
      entityId: newProjectId,
      action: 'Duplikasi Proyek',
      summary: `Proyek "${p.name}" diduplikasi.`,
    });
    notify('Proyek berhasil diduplikasi secara lokal.', 'success');
    await load();
  };

  const deleteProject = async (p: RabProject) => {
    if (!uid) return;
    const local = getCustomerDb(uid);
    const projectRabs = rabs.filter((r) => r.projectId === p.id);
    await local.transaction('rw', [local.projects, local.rab_documents, local.rab_groups, local.rab_items], async () => {
      for (const r of projectRabs) {
        await local.rab_groups.where('rabId').equals(r.id).delete();
        await local.rab_items.where('rabId').equals(r.id).delete();
        await local.rab_documents.delete(r.id);
      }
      await local.projects.delete(p.id);
    });
    notify(`Proyek "${p.name}" dihapus dari perangkat lokal.`, 'success');
    await load();
  };

  return (
    <DashboardLayout
      mode="customer"
      title="Proyek Saya"
      breadcrumb="Workspace / Proyek Saya (Lokal)"
      actions={
        <Link to="/app/buat-rab">
          <Button variant="primary" size="sm">
            <Plus className="w-3.5 h-3.5" />
            <span>Buat RAB</span>
          </Button>
        </Link>
      }
    >
      <div className="mb-4 relative max-w-sm">
        <Search className="w-4 h-4 text-[#5F6368] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama proyek, lokasi, kategori..."
          className="w-full pl-9 pr-3 py-2 text-sm border border-[#E5E7EB] rounded-lg"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada proyek lokal"
          description="Buat RAB baru untuk memulai. Seluruh proyek tersimpan aman di IndexedDB perangkat ini."
          action={
            <Link to="/app/buat-rab">
              <Button variant="primary" size="sm">Buat RAB Pertama</Button>
            </Link>
          }
        />
      ) : (
        <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F4F5F6] border-b border-[#E5E7EB] text-[#5F6368]">
                <tr>
                  <th className="text-left px-4 py-2.5 font-semibold">Proyek</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Kategori</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Luas</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Metode</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Nilai RAB</th>
                  <th className="text-left px-4 py-2.5 font-semibold">Diperbarui</th>
                  <th className="text-right px-4 py-2.5 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filtered.map((p) => {
                  const rab = rabs.find((r) => r.id === p.latestRabId || r.projectId === p.id);
                  return (
                    <tr key={p.id} className="hover:bg-[#F9FAFB]">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#202124]">{p.name}</div>
                        <div className="text-[11px] text-[#5F6368]">{p.location || '-'}</div>
                      </td>
                      <td className="px-4 py-3">{p.categoryName}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{p.totalArea} m²</td>
                      <td className="px-4 py-3 uppercase text-[11px]">{p.calculationMethod}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
                        {rab ? formatIDR(rab.roundedTotal) : '-'}
                      </td>
                      <td className="px-4 py-3 text-[#5F6368]">{formatDateID(p.updatedAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {rab && (
                            <Link to={`/app/rab/${rab.id}`}>
                              <Button variant="primary" size="sm">
                                <span>Editor</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </Button>
                            </Link>
                          )}
                          <Button variant="secondary" size="sm" onClick={() => duplicateProject(p)} title="Duplikasi">
                            <Copy className="w-3.5 h-3.5" />
                          </Button>
                          <Button variant="danger" size="sm" onClick={() => deleteProject(p)} title="Hapus">
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
