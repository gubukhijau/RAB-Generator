import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { generateId } from '../../calculations/format';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import {
  deleteProjectCategory,
  listProjectCategories,
  saveProjectCategory,
} from '../../services/cloudService';
import type { ProjectCategory } from '../../types';

export function AdminCategories() {
  const { notify } = useToast();
  const [rows, setRows] = useState<ProjectCategory[]>([]);
  const [editing, setEditing] = useState<ProjectCategory | null>(null);

  const load = async () => {
    try {
      setRows(await listProjectCategories(50));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal memuat kategori.', 'error');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async () => {
    if (!editing || !editing.name.trim()) {
      notify('Nama kategori wajib diisi.', 'error');
      return;
    }
    try {
      await saveProjectCategory(editing);
      notify('Kategori proyek tersimpan.', 'success');
      setEditing(null);
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan kategori.', 'error');
    }
  };

  return (
    <DashboardLayout
      mode="admin"
      title="Kategori Proyek"
      breadcrumb="Admin / Kategori Proyek"
      actions={
        <Button
          variant="primary"
          size="sm"
          onClick={() =>
            setEditing({
              id: generateId('cat'),
              code: '',
              name: '',
              description: '',
              active: true,
              sortOrder: rows.length + 1,
              updatedAt: new Date().toISOString(),
            })
          }
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Tambah Kategori</span>
        </Button>
      }
    >
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-[#F4F5F6] border-b border-[#E5E7EB] text-[#5F6368]">
            <tr>
              <th className="text-left px-4 py-2.5 font-semibold">Kode</th>
              <th className="text-left px-4 py-2.5 font-semibold">Nama Kategori</th>
              <th className="text-left px-4 py-2.5 font-semibold">Deskripsi</th>
              <th className="text-left px-4 py-2.5 font-semibold">Status</th>
              <th className="text-right px-4 py-2.5 font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-mono">{r.code}</td>
                <td className="px-4 py-3 font-semibold text-[#202124]">{r.name}</td>
                <td className="px-4 py-3 text-[#5F6368]">{r.description}</td>
                <td className="px-4 py-3">{r.active ? 'Aktif' : 'Nonaktif'}</td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex gap-1.5">
                    <Button variant="secondary" size="sm" onClick={() => setEditing({ ...r })}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={async () => {
                        await deleteProjectCategory(r.id);
                        notify('Kategori dihapus.', 'success');
                        await load();
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Kategori Proyek">
        {editing && (
          <div className="space-y-4 text-xs">
            <label className="block">
              <span className="font-semibold">Kode</span>
              <input
                value={editing.code}
                onChange={(e) => setEditing({ ...editing, code: e.target.value })}
                className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
              />
            </label>
            <label className="block">
              <span className="font-semibold">Nama Kategori</span>
              <input
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
              />
            </label>
            <label className="block">
              <span className="font-semibold">Deskripsi</span>
              <input
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
              />
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={editing.active}
                onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
              />
              <span>Aktif</span>
            </label>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
              <Button variant="secondary" onClick={() => setEditing(null)}>Batal</Button>
              <Button variant="primary" onClick={handleSave}>Simpan</Button>
            </div>
          </div>
        )}
      </Modal>
    </DashboardLayout>
  );
}
