import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calculator, HardDrive, Plus } from 'lucide-react';
import { daysRemaining, formatDateID, formatDateTimeID, formatIDR } from '../../calculations/format';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../contexts/AuthContext';
import { getCustomerDb } from '../../database/localDb';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import type { LocalHistoryEntry, RabDocument, RabProject } from '../../types';

export function CustomerDashboard() {
  const { profile, firebaseUser } = useAuth();
  const uid = firebaseUser?.uid || '';
  const [projects, setProjects] = useState<RabProject[]>([]);
  const [rabs, setRabs] = useState<RabDocument[]>([]);
  const [history, setHistory] = useState<LocalHistoryEntry[]>([]);
  const [lastBackup, setLastBackup] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) return;
    const db = getCustomerDb(uid);
    Promise.all([
      db.projects.orderBy('updatedAt').reverse().toArray(),
      db.rab_documents.orderBy('updatedAt').reverse().toArray(),
      db.local_history.orderBy('createdAt').reverse().limit(10).toArray(),
      db.app_settings.get('last_backup_at'),
    ])
      .then(([p, r, h, b]) => {
        setProjects(p);
        setRabs(r);
        setHistory(h);
        setLastBackup(b ? String(b.value) : null);
      })
      .catch(console.error);
  }, [uid]);

  const remain = daysRemaining(profile?.subscriptionExpiresAt);
  const subStatus = profile?.subscriptionStatus || 'trial';

  return (
    <DashboardLayout
      mode="customer"
      title="Dashboard Pelanggan"
      breadcrumb="Workspace / Ringkasan"
      actions={
        <>
          <Link to="/app/backup">
            <Button variant="secondary" size="sm">
              <HardDrive className="w-3.5 h-3.5" />
              <span>Backup Database</span>
            </Button>
          </Link>
          <Link to="/app/buat-rab">
            <Button variant="primary" size="sm">
              <Plus className="w-3.5 h-3.5" />
              <span>Buat RAB</span>
            </Button>
          </Link>
        </>
      }
    >
      {/* KPI Row */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
          <div className="text-xs font-medium text-[#5F6368]">Paket Langganan</div>
          <div className="text-xl font-bold text-[#202124] mt-1.5">
            {profile?.subscriptionPlanName || 'Free Trial'}
          </div>
          <div className="text-[11px] font-semibold mt-1">
            <span
              className={
                subStatus === 'active'
                  ? 'text-[#16A34A]'
                  : subStatus === 'trial'
                  ? 'text-[#D97706]'
                  : 'text-[#DC2626]'
              }
            >
              {subStatus.toUpperCase()}
            </span>
            <span className="text-[#5F6368] font-normal"> · {formatDateID(profile?.subscriptionExpiresAt)}</span>
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
          <div className="text-xs font-medium text-[#5F6368]">Sisa Masa Aktif</div>
          <div className="font-mono text-2xl font-bold text-[#202124] tabular-nums mt-1.5">
            {remain} Hari
          </div>
          <Link to="/app/langganan" className="text-[11px] font-semibold text-[#202124] hover:underline mt-1 inline-block">
            Kelola / Perpanjang
          </Link>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
          <div className="text-xs font-medium text-[#5F6368]">Total Proyek Lokal</div>
          <div className="font-mono text-2xl font-bold text-[#202124] tabular-nums mt-1.5">
            {projects.length}
          </div>
          <div className="text-[11px] text-[#5F6368] mt-1">Tersimpan privat di browser ini</div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl p-5">
          <div className="text-xs font-medium text-[#5F6368]">Total Dokumen RAB</div>
          <div className="font-mono text-2xl font-bold text-[#202124] tabular-nums mt-1.5">
            {rabs.length}
          </div>
          <div className="text-[11px] text-[#5F6368] mt-1">
            Backup terakhir: {lastBackup ? formatDateID(lastBackup) : 'Belum pernah'}
          </div>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#202124]">Proyek Terbaru</h2>
            <Link to="/app/proyek" className="text-xs font-semibold text-[#5F6368] hover:text-[#202124]">
              Lihat Semua
            </Link>
          </div>
          {projects.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Calculator className="w-5 h-5" />}
                title="Belum ada proyek tersimpan"
                description="Mulai buat RAB otomatis dari dimensi proyek atau mode manual. Seluruh data tersimpan offline di perangkat Anda."
                action={
                  <Link to="/app/buat-rab">
                    <Button variant="primary" size="sm">Buat RAB Pertama</Button>
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {projects.slice(0, 6).map((p) => {
                const rab = rabs.find((r) => r.id === p.latestRabId || r.projectId === p.id);
                return (
                  <div key={p.id} className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-[#F9FAFB]">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#202124] truncate">{p.name}</div>
                      <div className="text-xs text-[#5F6368] truncate">
                        {p.categoryName} · {p.totalArea} m² · {p.floors} lantai · {formatDateID(p.updatedAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {rab && (
                        <div className="text-right hidden sm:block">
                          <div className="font-mono text-xs font-bold text-[#202124] tabular-nums">
                            {formatIDR(rab.roundedTotal)}
                          </div>
                          <div className="text-[11px] text-[#5F6368]">{rab.calculationMethod.toUpperCase()}</div>
                        </div>
                      )}
                      {rab && (
                        <Link to={`/app/rab/${rab.id}`}>
                          <Button variant="secondary" size="sm">
                            <span>Buka</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#202124]">Aktivitas Lokal Terbaru</h2>
            <Link to="/app/riwayat" className="text-xs font-semibold text-[#5F6368] hover:text-[#202124]">
              Riwayat
            </Link>
          </div>
          {history.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#5F6368]">
              Aktivitas pembuatan, penyuntingan, dan backup RAB akan tampil di sini.
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {history.map((h) => (
                <div key={h.id} className="px-5 py-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#202124]">{h.action}</span>
                    <span className="text-[11px] text-[#5F6368] whitespace-nowrap">{formatDateTimeID(h.createdAt)}</span>
                  </div>
                  <p className="text-[#5F6368] mt-0.5">{h.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Browser Storage Notice */}
      <div className="mt-6 p-4 rounded-xl bg-[#F4F5F6] border border-[#E5E7EB] text-xs text-[#5F6368] leading-relaxed">
        <strong className="text-[#202124]">Catatan Privasi &amp; Penyimpanan Lokal:</strong> Seluruh proyek dan dokumen RAB Anda disimpan di IndexedDB khusus akun Anda pada browser ini (dapat diakses offline dan tidak hilang saat logout atau langganan berakhir). Data lokal tidak otomatis tersinkronisasi lintas perangkat dan dapat hilang jika penyimpanan browser dibersihkan—lakukan backup JSON secara berkala.
      </div>
    </DashboardLayout>
  );
}
