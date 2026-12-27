import { useEffect, useState } from 'react';
import { Copy, Trash2 } from 'lucide-react';
import { generateId } from '../../calculations/format';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { useAuth } from '../../contexts/AuthContext';
import { getCustomerDb } from '../../database/localDb';
import { getReferenceTemplates } from '../../database/seedCentralData';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { listProjectTemplates } from '../../services/cloudService';
import type { ProjectTemplate } from '../../types';

export function CustomerTemplates() {
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid || '';
  const { notify } = useToast();
  const [personal, setPersonal] = useState<ProjectTemplate[]>([]);
  const [central, setCentral] = useState<ProjectTemplate[]>(getReferenceTemplates());

  const load = async () => {
    if (!uid) return;
    setPersonal(await getCustomerDb(uid).personal_templates.toArray());
    listProjectTemplates(50)
      .then((t) => {
        const pub = t.filter((x) => x.status === 'published');
        if (pub.length) setCentral(pub);
      })
      .catch(() => undefined);
  };

  useEffect(() => {
    load();
  }, [uid]);

  const copyTemplate = async (tpl: ProjectTemplate) => {
    if (!uid) return;
    await getCustomerDb(uid).personal_templates.put({
      ...JSON.parse(JSON.stringify(tpl)),
      id: generateId('ptpl'),
      name: `${tpl.name} (Pribadi)`,
      sourceId: tpl.id,
      version: 1,
      updatedAt: new Date().toISOString(),
    });
    notify('Template disalin ke koleksi pribadi lokal Anda.', 'success');
    await load();
  };

  return (
    <DashboardLayout mode="customer" title="Template Saya" breadcrumb="Workspace / Template Saya">
      <div className="space-y-8">
        <section>
          <h2 className="text-sm font-bold text-[#202124] mb-3">Template Pribadi (Lokal)</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {personal.map((t) => (
              <div key={t.id} className="bg-white border border-[#E5E7EB] rounded-xl p-5 flex flex-col">
                <div className="text-[11px] font-mono text-[#5F6368]">{t.code} · {t.groups.length} kelompok</div>
                <div className="text-sm font-bold text-[#202124] mt-1">{t.name}</div>
                <p className="text-xs text-[#5F6368] mt-1 flex-1">{t.description}</p>
                <div className="flex justify-end mt-4">
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={async () => {
                      await getCustomerDb(uid).personal_templates.delete(t.id);
                      await load();
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </Button>
                </div>
              </div>
            ))}
            {personal.length === 0 && (
              <div className="col-span-full p-6 bg-[#F4F5F6] border border-[#E5E7EB] rounded-xl text-xs text-[#5F6368]">
                Belum ada template pribadi. Salin dari template pusat di bawah atau simpan langsung dari Wizard Buat RAB.
              </div>
            )}
          </div>
        </section>

        <section>
          <h2 className="text-sm font-bold text-[#202124] mb-3">Template Pusat Tersedia</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {central.map((t) => (
              <div key={t.id} className="bg-white border border-[#E5E7EB] rounded-xl p-5 flex flex-col">
                <div className="text-[11px] font-mono text-[#5F6368]">{t.code} · v{t.version}</div>
                <div className="text-sm font-bold text-[#202124] mt-1">{t.name}</div>
                <p className="text-xs text-[#5F6368] mt-1 flex-1">{t.description}</p>
                <div className="flex justify-end mt-4">
                  <Button variant="secondary" size="sm" onClick={() => copyTemplate(t)}>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin ke Pribadi</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
