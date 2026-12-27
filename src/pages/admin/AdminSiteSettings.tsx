import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import {
  DEFAULT_RAB_SETTINGS,
  DEFAULT_SEO_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_SYSTEM_SETTINGS,
} from '../../config/constants';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { getSettingDoc, saveSettingDoc } from '../../services/cloudService';

export function AdminSiteSettings({ section }: { section: 'website' | 'seo' | 'system' }) {
  const { notify } = useToast();
  const [site, setSite] = useState(DEFAULT_SITE_SETTINGS);
  const [seo, setSeo] = useState(DEFAULT_SEO_SETTINGS);
  const [rab, setRab] = useState(DEFAULT_RAB_SETTINGS);
  const [system, setSystem] = useState(DEFAULT_SYSTEM_SETTINGS);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getSettingDoc('site', DEFAULT_SITE_SETTINGS).then(setSite);
    getSettingDoc('seo', DEFAULT_SEO_SETTINGS).then(setSeo);
    getSettingDoc('rab', DEFAULT_RAB_SETTINGS).then(setRab);
    getSettingDoc('system', DEFAULT_SYSTEM_SETTINGS).then(setSystem);
  }, []);

  const title =
    section === 'website'
      ? 'Pengaturan Website'
      : section === 'seo'
      ? 'Pengaturan SEO'
      : 'Pengaturan Sistem & RAB';

  const handleSave = async () => {
    setSaving(true);
    try {
      if (section === 'website') {
        await saveSettingDoc('site', site as unknown as Record<string, unknown>);
      } else if (section === 'seo') {
        await saveSettingDoc('seo', seo as unknown as Record<string, unknown>);
      } else {
        await Promise.all([
          saveSettingDoc('rab', rab as unknown as Record<string, unknown>),
          saveSettingDoc('system', system as unknown as Record<string, unknown>),
        ]);
      }
      notify(`${title} berhasil disimpan.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout mode="admin" title={title} breadcrumb={`Admin / ${title}`}>
      <div className="max-w-3xl bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-5 text-xs">
        {section === 'website' && (
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="font-semibold">Nama Aplikasi</span>
              <input value={site.appName} onChange={(e) => setSite({ ...site, appName: e.target.value })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm" />
            </label>
            <label className="block">
              <span className="font-semibold">Nama Perusahaan</span>
              <input value={site.companyName} onChange={(e) => setSite({ ...site, companyName: e.target.value })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm" />
            </label>
            <label className="block sm:col-span-2">
              <span className="font-semibold">Tagline</span>
              <input value={site.tagline} onChange={(e) => setSite({ ...site, tagline: e.target.value })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm" />
            </label>
            <label className="block">
              <span className="font-semibold">Email Dukungan</span>
              <input value={site.email} onChange={(e) => setSite({ ...site, email: e.target.value })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm" />
            </label>
            <label className="block">
              <span className="font-semibold">WhatsApp</span>
              <input value={site.whatsapp} onChange={(e) => setSite({ ...site, whatsapp: e.target.value })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm" />
            </label>
            <label className="block sm:col-span-2">
              <span className="font-semibold">Alamat Perusahaan</span>
              <input value={site.address} onChange={(e) => setSite({ ...site, address: e.target.value })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm" />
            </label>
          </div>
        )}

        {section === 'seo' && (
          <div className="space-y-4">
            <label className="block">
              <span className="font-semibold">Meta Title</span>
              <input value={seo.metaTitle} onChange={(e) => setSeo({ ...seo, metaTitle: e.target.value })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm" />
            </label>
            <label className="block">
              <span className="font-semibold">Meta Description</span>
              <textarea rows={3} value={seo.metaDescription} onChange={(e) => setSeo({ ...seo, metaDescription: e.target.value })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm" />
            </label>
            <label className="block">
              <span className="font-semibold">Keywords</span>
              <input value={seo.keywords} onChange={(e) => setSeo({ ...seo, keywords: e.target.value })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm" />
            </label>
            <label className="block">
              <span className="font-semibold">Robots Policy</span>
              <select value={seo.robotsPolicy} onChange={(e) => setSeo({ ...seo, robotsPolicy: e.target.value })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm">
                <option value="index, follow">index, follow</option>
                <option value="noindex, nofollow">noindex, nofollow</option>
              </select>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={seo.sitemapEnabled} onChange={(e) => setSeo({ ...seo, sitemapEnabled: e.target.checked })} />
              <span>Aktifkan konfigurasi sitemap</span>
            </label>
          </div>
        )}

        {section === 'system' && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="font-semibold">Format Nomor Dokumen RAB</span>
                <input value={rab.numberingFormat} onChange={(e) => setRab({ ...rab, numberingFormat: e.target.value })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono" />
              </label>
              <label className="block">
                <span className="font-semibold">Pembulatan Harga (Rp)</span>
                <input type="number" value={rab.roundingStep} onChange={(e) => setRab({ ...rab, roundingStep: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono" />
              </label>
              <label className="block">
                <span className="font-semibold">Default Overhead (%)</span>
                <input type="number" value={rab.defaultOverheadPct} onChange={(e) => setRab({ ...rab, defaultOverheadPct: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono" />
              </label>
              <label className="block">
                <span className="font-semibold">Default Profit (%)</span>
                <input type="number" value={rab.defaultProfitPct} onChange={(e) => setRab({ ...rab, defaultProfitPct: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono" />
              </label>
              <label className="block">
                <span className="font-semibold">Default Pajak (%)</span>
                <input type="number" value={rab.defaultTaxPct} onChange={(e) => setRab({ ...rab, defaultTaxPct: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono" />
              </label>
              <label className="block">
                <span className="font-semibold">Masa Trial Default (hari)</span>
                <input type="number" value={system.defaultTrialDays} onChange={(e) => setSystem({ ...system, defaultTrialDays: Number(e.target.value) })} className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono" />
              </label>
            </div>
            <div className="flex flex-wrap gap-6 pt-2 border-t border-[#E5E7EB]">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={system.registrationEnabled} onChange={(e) => setSystem({ ...system, registrationEnabled: e.target.checked })} />
                <span>Izinkan Pendaftaran Baru</span>
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={system.maintenanceMode} onChange={(e) => setSystem({ ...system, maintenanceMode: e.target.checked })} />
                <span>Mode Maintenance</span>
              </label>
            </div>
          </div>
        )}

        <div className="flex justify-end pt-3 border-t border-[#E5E7EB]">
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
