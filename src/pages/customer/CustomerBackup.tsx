import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Download, HardDrive, Upload } from 'lucide-react';
import { formatDateTimeID } from '../../calculations/format';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../contexts/AuthContext';
import {
  createLocalBackupJson,
  downloadTextFile,
  restoreLocalBackupJson,
} from '../../database/backup';
import { getCustomerDb } from '../../database/localDb';
import { DashboardLayout } from '../../layouts/DashboardLayout';

export function CustomerBackup() {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid || '';
  const { notify } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [stats, setStats] = useState({ projects: 0, rabs: 0, items: 0, materials: 0, ahsp: 0, lastBackup: '' });
  const [busy, setBusy] = useState(false);

  const loadStats = async () => {
    if (!uid) return;
    const local = getCustomerDb(uid);
    const [projects, rabs, items, materials, ahsp, lb] = await Promise.all([
      local.projects.count(),
      local.rab_documents.count(),
      local.rab_items.count(),
      local.materials.count(),
      local.ahsp_personal.count(),
      local.app_settings.get('last_backup_at'),
    ]);
    setStats({
      projects,
      rabs,
      items,
      materials,
      ahsp,
      lastBackup: lb ? String(lb.value) : '',
    });
  };

  useEffect(() => {
    loadStats();
  }, [uid]);

  const handleExport = async () => {
    if (!uid) return;
    setBusy(true);
    try {
      const json = await createLocalBackupJson(uid);
      const dateStr = new Date().toISOString().slice(0, 10);
      downloadTextFile(json, `rab-generator-backup-${dateStr}.json`);
      notify('File backup JSON berhasil diunduh.', 'success');
      await loadStats();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal membuat backup.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (file: File) => {
    if (!uid) return;
    setBusy(true);
    try {
      const text = await file.text();
      const result = await restoreLocalBackupJson(uid, text);
      notify(
        `Restore selesai: ${result.restoredCounts.projects || 0} proyek baru, ${result.restoredCounts.rab_documents || 0} RAB baru (${result.skippedDuplicates} duplikat dilewati).`,
        'success'
      );
      await loadStats();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Restore gagal.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardLayout mode="customer" title="Backup & Restore Database" breadcrumb="Workspace / Backup Database">
      <div className="max-w-3xl space-y-6">
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
            <div className="text-xs text-[#5F6368]">Proyek &amp; RAB</div>
            <div className="font-mono text-xl font-bold mt-1">{stats.projects} / {stats.rabs}</div>
            <div className="text-[11px] text-[#5F6368]">{stats.items} total item pekerjaan</div>
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
            <div className="text-xs text-[#5F6368]">Database Pribadi</div>
            <div className="font-mono text-xl font-bold mt-1">{stats.materials} mat · {stats.ahsp} AHSP</div>
            <div className="text-[11px] text-[#5F6368]">Terisolasi per akun</div>
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
            <div className="text-xs text-[#5F6368]">Backup Terakhir</div>
            <div className="text-sm font-bold mt-1">{stats.lastBackup ? formatDateTimeID(stats.lastBackup) : 'Belum pernah'}</div>
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-5">
          <div className="flex items-start gap-3">
            <HardDrive className="w-5 h-5 text-[#202124] shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <h2 className="text-sm font-bold text-[#202124]">Ekspor Backup JSON Lengkap</h2>
              <p className="text-[#5F6368] leading-relaxed">
                Mencadangkan seluruh tabel lokal Anda (proyek, RAB, grup, item, material, tenaga kerja, peralatan, AHSP pribadi, template pribadi, pengaturan, dan riwayat) ke satu file JSON.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" onClick={handleExport} disabled={busy}>
              <Download className="w-4 h-4" />
              <span>Unduh Backup JSON</span>
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleRestore(f);
                e.target.value = '';
              }}
            />
            <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={busy}>
              <Upload className="w-4 h-4" />
              <span>Restore dari File JSON</span>
            </Button>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-3 text-xs text-[#92400E]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-1 leading-relaxed">
            <div className="font-bold">Peringatan Penting Penyimpanan Browser</div>
            <p>
              Data lokal Anda tidak dihapus saat logout, masa langganan habis, atau akun ditangguhkan. Namun, data dapat hilang permanen apabila Anda membersihkan cache/storage browser atau mengganti perangkat. Simpan file backup JSON secara berkala. Proses restore memvalidasi versi skema dan otomatis mencegah duplikasi ID.
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
