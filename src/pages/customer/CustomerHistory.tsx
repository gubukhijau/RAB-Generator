import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatDateTimeID, formatIDR } from '../../calculations/format';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../contexts/AuthContext';
import { getCustomerDb } from '../../database/localDb';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import type { LocalHistoryEntry } from '../../types';

export function CustomerHistory() {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid || '';
  const [rows, setRows] = useState<LocalHistoryEntry[]>([]);

  useEffect(() => {
    if (!uid) return;
    getCustomerDb(uid)
      .local_history.orderBy('createdAt')
      .reverse()
      .limit(100)
      .toArray()
      .then(setRows)
      .catch(console.error);
  }, [uid]);

  return (
    <DashboardLayout mode="customer" title="Riwayat RAB & Aktivitas" breadcrumb="Workspace / Riwayat RAB">
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F4F5F6] border-b border-[#E5E7EB] text-[#5F6368]">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Waktu</th>
                <th className="text-left px-4 py-2.5 font-semibold">Aksi</th>
                <th className="text-left px-4 py-2.5 font-semibold">Ringkasan</th>
                <th className="text-right px-4 py-2.5 font-semibold">Total Snapshot</th>
                <th className="text-right px-4 py-2.5 font-semibold">Tautan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {rows.map((h) => (
                <tr key={h.id}>
                  <td className="px-4 py-3 text-[#5F6368] whitespace-nowrap">{formatDateTimeID(h.createdAt)}</td>
                  <td className="px-4 py-3 font-semibold text-[#202124]">{h.action}</td>
                  <td className="px-4 py-3 text-[#5F6368]">{h.summary}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">
                    {h.snapshotTotal ? formatIDR(h.snapshotTotal) : '-'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {h.entityType === 'rab' ? (
                      <Link to={`/app/rab/${h.entityId}`}>
                        <Button variant="secondary" size="sm">Buka RAB</Button>
                      </Link>
                    ) : (
                      '-'
                    )}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#5F6368]">
                    Belum ada riwayat aktivitas lokal.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}
