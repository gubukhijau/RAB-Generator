import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from 'lucide-react';
import { formatIdNumberOrZero, generateId } from '../../calculations/wizardHelpers';
import { generateRabFromSpec } from '../../calculations/rabEngine';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/Toast';
import { DEFAULT_RAB_SETTINGS } from '../../config/constants';
import { useAuth } from '../../contexts/AuthContext';
import { getCustomerDb, logLocalHistory } from '../../database/localDb';
import {
  getReferenceAhsp,
  getReferenceCategories,
  getReferenceTemplates,
} from '../../database/seedCentralData';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { requestAiWbsDraft, type AiWbsSuggestion } from '../../services/apiService';
import {
  getSettingDoc,
  incrementOwnRabUsage,
  listMasterAhsp,
  listProjectCategories,
  listProjectTemplates,
} from '../../services/cloudService';
import type {
  CalculationMethod,
  FloorDimension,
  MasterAhsp,
  ProjectCategory,
  ProjectTemplate,
  RabInputSpec,
} from '../../types';

const initialSpec = (preparedBy = ''): RabInputSpec => ({
  projectName: '',
  projectOwner: '',
  clientName: '',
  projectLocation: '',
  projectCategoryId: 'rumah-tinggal',
  projectCategoryName: 'Rumah Tinggal',
  description: '',
  projectDate: new Date().toISOString().slice(0, 10),
  preparedBy,
  notes: '',
  buildingWidth: 8,
  buildingLength: 12,
  floors: 1,
  floorHeight: 3.6,
  ceilingHeight: 3.1,
  landArea: 0,
  footprintArea: 96,
  floorAreas: [{ floorNumber: 1, label: 'Lantai Dasar', area: 96 }],
  totalBuildingArea: 96,
  bedrooms: 2,
  bathrooms: 1,
  livingRooms: 1,
  familyRooms: 1,
  kitchens: 1,
  diningRooms: 1,
  garages: 0,
  balconies: 0,
  storageRooms: 0,
  otherRooms: '',
  customRooms: [],
  foundationType: 'Batu Kali + Footplate',
  structureType: 'Beton Bertulang',
  wallType: 'Bata Ringan (Hebel)',
  roofType: 'Baja Ringan + Genteng Beton',
  roofShape: 'Pelana (Gable)',
  customStructureNote: '',
  foundationLengthM: 0,
  foundationWidthM: 0,
  foundationDepthM: 0,
  wallOpeningAreaM2: 0,
  roofSlopeDeg: 28,
  buildingQuality: 'standard',
  floorFinish: 'Granit Tile',
  ceilingFinish: 'Gypsum',
  paintingType: 'Cat Standar',
  doorType: 'Kayu',
  windowType: 'Aluminium & Kaca',
  customFinishingNote: '',
  electricalCapacity: '2200 VA',
  waterSource: 'PDAM',
  wastewaterSystem: 'Septic Tank + Resapan',
  additionalWorks: [],
  customAdditionalItems: [],
  calculationMethod: 'automatic',
  templateId: 'tpl-rumah-tinggal',
  costSettings: {
    overhead: { mode: 'percent', value: 0, base: 'directCost' },
    profit: { mode: 'percent', value: 0, base: 'subtotalWithOverhead' },
    contingency: { mode: 'percent', value: 0, base: 'subtotalWithProfit' },
    tax: { mode: 'percent', value: 0, base: 'subtotalBeforeTax' },
    transportationCost: 0,
    administrationCost: 0,
    discount: 0,
    additionalCost: 0,
  },
});

const METHOD_OPTIONS: { key: CalculationMethod; title: string; desc: string }[] = [
  { key: 'automatic', title: 'Otomatis AHSP', desc: 'Hitung dari dimensi & template AHSP.' },
  { key: 'hybrid', title: 'Hybrid', desc: 'Gabungan AHSP & edit manual.' },
  { key: 'manual', title: 'Manual', desc: 'Mulai dari lembar kerja kosong.' },
];

export function RabGeneratorWizard() {
  const { firebaseUser, profile } = useAuth();
  const uid = firebaseUser?.uid || '';
  const { notify } = useToast();
  const navigate = useNavigate();

  const [spec, setSpec] = useState<RabInputSpec>(() => initialSpec(profile?.displayName || ''));
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [categories, setCategories] = useState<ProjectCategory[]>(getReferenceCategories());
  const [templates, setTemplates] = useState<ProjectTemplate[]>(getReferenceTemplates());
  const [personalTemplates, setPersonalTemplates] = useState<ProjectTemplate[]>([]);
  const [centralAhsp, setCentralAhsp] = useState<MasterAhsp[]>(getReferenceAhsp());
  const [personalAhsp, setPersonalAhsp] = useState<MasterAhsp[]>([]);
  const [rabDefaults, setRabDefaults] = useState(DEFAULT_RAB_SETTINGS);
  const [generating, setGenerating] = useState(false);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AiWbsSuggestion | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    if (!uid) return;
    const local = getCustomerDb(uid);
    local.personal_templates.toArray().then(setPersonalTemplates).catch(() => undefined);
    local.ahsp_personal.toArray().then(setPersonalAhsp).catch(() => undefined);

    Promise.allSettled([
      listProjectCategories(50),
      listProjectTemplates(100),
      listMasterAhsp(200),
      getSettingDoc('rab', DEFAULT_RAB_SETTINGS),
    ]).then(([cRes, tRes, aRes, sRes]) => {
      if (cRes.status === 'fulfilled' && cRes.value.length > 0) setCategories(cRes.value);
      if (tRes.status === 'fulfilled' && tRes.value.length > 0) {
        setTemplates(tRes.value.filter((t) => t.status === 'published'));
      }
      if (aRes.status === 'fulfilled' && aRes.value.length > 0) setCentralAhsp(aRes.value);
      if (sRes.status === 'fulfilled') setRabDefaults(sRes.value);
    });
  }, [uid]);

  const allTemplates = useMemo(
    () => [...personalTemplates, ...templates],
    [personalTemplates, templates]
  );

  const syncDimensions = (width: number, length: number, floorsRaw: number) => {
    const w = Math.max(0, width);
    const l = Math.max(0, length);
    const floors = Math.max(1, Math.min(20, Math.round(floorsRaw || 1)));
    const footprint = Math.round(w * l * 100) / 100;
    const floorAreas: FloorDimension[] = Array.from({ length: floors }, (_, idx) => ({
      floorNumber: idx + 1,
      label: idx === 0 ? 'Lantai Dasar' : `Lantai ${idx + 1}`,
      area: footprint,
    }));
    const totalBuildingArea = Math.round(footprint * floors * 100) / 100;
    setSpec((prev) => ({
      ...prev,
      buildingWidth: w,
      buildingLength: l,
      floors,
      footprintArea: footprint,
      floorAreas,
      totalBuildingArea,
    }));
  };

  const handleSaveAsTemplate = async () => {
    if (!uid) return;
    const baseTpl = allTemplates.find((t) => t.id === spec.templateId) || templates[0];
    if (!baseTpl) {
      notify('Pilih template dasar terlebih dahulu.', 'error');
      return;
    }
    const local = getCustomerDb(uid);
    const tplCopy: ProjectTemplate = {
      ...JSON.parse(JSON.stringify(baseTpl)),
      id: generateId('ptpl'),
      name: `${spec.projectName || 'Proyek'} — Template Pribadi`,
      sourceId: baseTpl.id,
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    await local.personal_templates.put(tplCopy);
    setPersonalTemplates((prev) => [tplCopy, ...prev]);
    notify('Disimpan ke Template Saya.', 'success');
  };

  const handleAskAiWbs = async () => {
    setAiError(null);
    setAiLoading(true);
    try {
      const roomLabels = [
        spec.bedrooms ? `${spec.bedrooms} kamar tidur` : '',
        spec.bathrooms ? `${spec.bathrooms} kamar mandi` : '',
      ].filter(Boolean);
      const res = await requestAiWbsDraft({
        projectName: spec.projectName || 'Proyek Konstruksi',
        projectCategory: spec.projectCategoryName,
        description: spec.description,
        buildingArea: spec.totalBuildingArea,
        floors: spec.floors,
        rooms: roomLabels,
        specifications: {
          foundation: spec.foundationType,
          structure: spec.structureType,
          wall: spec.wallType,
          roof: spec.roofType,
          floor: spec.floorFinish,
          ceiling: spec.ceilingFinish,
        },
      });
      setAiResult(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Asisten AI tidak tersedia saat ini.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!uid) return;
    if (!spec.projectName.trim()) {
      notify('Nama proyek wajib diisi.', 'error');
      return;
    }

    setGenerating(true);
    try {
      const local = getCustomerDb(uid);
      const existingDocs = await local.rab_documents.count();
      const selectedTemplate = allTemplates.find((t) => t.id === spec.templateId) || null;

      const bundle = generateRabFromSpec({
        ownerUid: uid,
        spec,
        template: selectedTemplate,
        ahspList: centralAhsp,
        personalAhspList: personalAhsp,
        numberingFormat: rabDefaults.numberingFormat,
        roundingStep: rabDefaults.roundingStep,
        existingSequence: existingDocs + 1,
      });

      await local.transaction(
        'rw',
        [local.projects, local.rab_documents, local.rab_groups, local.rab_items],
        async () => {
          await local.projects.put(bundle.project);
          await local.rab_documents.put(bundle.document);
          await local.rab_groups.bulkPut(bundle.groups);
          await local.rab_items.bulkPut(bundle.items);
        }
      );

      await logLocalHistory(uid, {
        entityType: 'rab',
        entityId: bundle.document.id,
        action: 'Generate Draft RAB',
        summary: `${bundle.project.name} (${spec.calculationMethod.toUpperCase()}) · ${bundle.items.length} item pekerjaan.`,
        snapshotTotal: bundle.document.roundedTotal,
      });

      incrementOwnRabUsage(uid, profile?.usageRabCount || 0).catch(() => undefined);

      notify('Draft RAB berhasil dibuat.', 'success');
      navigate(`/app/rab/${bundle.document.id}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gagal membuat draft RAB.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const isManual = spec.calculationMethod === 'manual';
  const showDimensionWarning =
    !isManual && (spec.buildingWidth <= 0 || spec.buildingLength <= 0 || spec.floorHeight <= 0);

  return (
    <DashboardLayout
      mode="customer"
      title="Buat RAB Baru"
      breadcrumb="Workspace / Buat RAB"
    >
      <form
        onSubmit={handleGenerate}
        className="bg-white border border-[#E5E7EB] rounded-2xl p-5 sm:p-7 max-w-3xl space-y-6"
      >
        {/* 1. Info Proyek */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-[#202124]">1. Info Proyek</h2>
          <div className="grid sm:grid-cols-2 gap-3.5 text-xs">
            <label className="block sm:col-span-2">
              <span className="font-semibold text-[#202124]">Nama Proyek *</span>
              <input
                value={spec.projectName}
                onChange={(e) => setSpec({ ...spec, projectName: e.target.value })}
                placeholder="Contoh: Pembangunan Rumah Tipe 96"
                className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                required
              />
            </label>
            <label className="block">
              <span className="font-semibold text-[#202124]">Kategori Proyek</span>
              <select
                value={spec.projectCategoryId}
                onChange={(e) => {
                  const cat = categories.find((c) => c.id === e.target.value);
                  const matchingTpl = allTemplates.find((t) => t.categoryId === e.target.value);
                  setSpec({
                    ...spec,
                    projectCategoryId: e.target.value,
                    projectCategoryName: cat?.name || e.target.value,
                    templateId: matchingTpl ? matchingTpl.id : spec.templateId,
                  });
                }}
                className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="font-semibold text-[#202124]">Lokasi (Opsional)</span>
              <input
                value={spec.projectLocation}
                onChange={(e) => setSpec({ ...spec, projectLocation: e.target.value })}
                placeholder="Kota / Provinsi"
                className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm"
              />
            </label>
          </div>
        </section>

        {/* 2. Metode Hitung */}
        <section className="space-y-3 pt-5 border-t border-[#E5E7EB]">
          <h2 className="text-sm font-bold text-[#202124]">2. Metode Perhitungan</h2>
          <div className="grid sm:grid-cols-3 gap-2.5">
            {METHOD_OPTIONS.map((opt) => {
              const active = spec.calculationMethod === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setSpec({ ...spec, calculationMethod: opt.key })}
                  className={`text-left px-3.5 py-3 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#F2FCE0] border-[#202124]'
                      : 'bg-white border-[#E5E7EB] hover:bg-[#F4F5F6]'
                  }`}
                >
                  <div className="text-xs font-bold text-[#202124]">{opt.title}</div>
                  <div className="text-[11px] text-[#5F6368] mt-0.5 leading-snug">{opt.desc}</div>
                </button>
              );
            })}
          </div>

          {!isManual && (
            <label className="block text-xs max-w-md pt-1">
              <span className="font-semibold text-[#202124]">Template Pekerjaan</span>
              <select
                value={spec.templateId || ''}
                onChange={(e) => setSpec({ ...spec, templateId: e.target.value })}
                className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm bg-white"
              >
                {allTemplates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.sourceId ? 'Pribadi' : `Pusat v${t.version}`})
                  </option>
                ))}
              </select>
            </label>
          )}
        </section>

        {/* 3. Dimensi Utama (only when automatic / hybrid) */}
        {!isManual && (
          <section className="space-y-3 pt-5 border-t border-[#E5E7EB]">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-sm font-bold text-[#202124]">3. Dimensi Utama</h2>
              <div className="text-[11px] font-mono tabular-nums text-[#5F6368]">
                Tapak: <strong className="text-[#202124]">{spec.footprintArea} m²</strong> · Total Luas:{' '}
                <strong className="text-[#202124]">{spec.totalBuildingArea} m²</strong>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <label className="block">
                <span className="font-semibold">Lebar (m)</span>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={spec.buildingWidth}
                  onChange={(e) =>
                    syncDimensions(formatIdNumberOrZero(e.target.value), spec.buildingLength, spec.floors)
                  }
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Panjang (m)</span>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={spec.buildingLength}
                  onChange={(e) =>
                    syncDimensions(spec.buildingWidth, formatIdNumberOrZero(e.target.value), spec.floors)
                  }
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Jumlah Lantai</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={spec.floors}
                  onChange={(e) =>
                    syncDimensions(spec.buildingWidth, spec.buildingLength, Number(e.target.value))
                  }
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Tinggi Dinding (m)</span>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={spec.floorHeight}
                  onChange={(e) =>
                    setSpec({ ...spec, floorHeight: formatIdNumberOrZero(e.target.value) })
                  }
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <label className="block">
                <span className="font-semibold">Kamar Tidur</span>
                <input
                  type="number"
                  min={0}
                  value={spec.bedrooms}
                  onChange={(e) => setSpec({ ...spec, bedrooms: Math.max(0, Number(e.target.value)) })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Kamar Mandi</span>
                <input
                  type="number"
                  min={0}
                  value={spec.bathrooms}
                  onChange={(e) => setSpec({ ...spec, bathrooms: Math.max(0, Number(e.target.value)) })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block">
                <span className="font-semibold">Bentuk Atap</span>
                <select
                  value={spec.roofShape}
                  onChange={(e) => setSpec({ ...spec, roofShape: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm bg-white"
                >
                  {['Pelana (Gable)', 'Limas (Hip)', 'Datar (Flat)', 'Kombinasi'].map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
              {spec.roofShape !== 'Datar (Flat)' && (
                <label className="block">
                  <span className="font-semibold">Kemiringan Atap (°)</span>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={spec.roofSlopeDeg}
                    onChange={(e) =>
                      setSpec({ ...spec, roofSlopeDeg: formatIdNumberOrZero(e.target.value) })
                    }
                    className="mt-1 w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-sm font-mono"
                  />
                </label>
              )}
            </div>

            {showDimensionWarning && (
              <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Lebar, panjang, dan tinggi dinding sebaiknya lebih dari 0 agar volume dihitung akurat.</span>
              </div>
            )}
          </section>
        )}

        {/* Collapsible Optional / Advanced Fields */}
        <section className="pt-4 border-t border-[#E5E7EB]">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex items-center gap-2 text-xs font-semibold text-[#5F6368] hover:text-[#202124] cursor-pointer"
          >
            {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            <span>{showAdvanced ? 'Sembunyikan' : 'Tampilkan'} Pengaturan Lanjutan (Opsional)</span>
          </button>

          {showAdvanced && (
            <div className="mt-4 space-y-5 text-xs bg-[#F4F5F6] border border-[#E5E7EB] rounded-xl p-4 sm:p-5">
              {/* Optional Project Details */}
              <div className="grid sm:grid-cols-3 gap-3">
                <label className="block">
                  <span className="font-semibold">Pemilik Proyek / Klien</span>
                  <input
                    value={spec.projectOwner}
                    onChange={(e) =>
                      setSpec({ ...spec, projectOwner: e.target.value, clientName: e.target.value })
                    }
                    className="mt-1 w-full px-3 py-2 bg-white border border-[#E5E7EB] rounded-lg text-sm"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold">Tanggal Dokumen</span>
                  <input
                    type="date"
                    value={spec.projectDate}
                    onChange={(e) => setSpec({ ...spec, projectDate: e.target.value })}
                    className="mt-1 w-full px-3 py-2 bg-white border border-[#E5E7EB] rounded-lg text-sm"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold">Disusun Oleh</span>
                  <input
                    value={spec.preparedBy}
                    onChange={(e) => setSpec({ ...spec, preparedBy: e.target.value })}
                    className="mt-1 w-full px-3 py-2 bg-white border border-[#E5E7EB] rounded-lg text-sm"
                  />
                </label>
              </div>

              {/* Optional Technical Dimensions */}
              {!isManual && (
                <div className="space-y-2 pt-3 border-t border-[#E5E7EB]">
                  <div className="font-semibold text-[#202124]">
                    Dimensi Teknis Tambahan (Kosongkan jika belum ada gambar kerja)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <label className="block">
                      <span className="text-[#5F6368]">Panjang Pondasi (m¹)</span>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        value={spec.foundationLengthM}
                        onChange={(e) =>
                          setSpec({ ...spec, foundationLengthM: formatIdNumberOrZero(e.target.value) })
                        }
                        className="mt-1 w-full px-3 py-2 bg-white border border-[#E5E7EB] rounded-lg font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[#5F6368]">Lebar Galian (m)</span>
                      <input
                        type="number"
                        step="0.05"
                        min={0}
                        value={spec.foundationWidthM}
                        onChange={(e) =>
                          setSpec({ ...spec, foundationWidthM: formatIdNumberOrZero(e.target.value) })
                        }
                        className="mt-1 w-full px-3 py-2 bg-white border border-[#E5E7EB] rounded-lg font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[#5F6368]">Kedalaman (m)</span>
                      <input
                        type="number"
                        step="0.05"
                        min={0}
                        value={spec.foundationDepthM}
                        onChange={(e) =>
                          setSpec({ ...spec, foundationDepthM: formatIdNumberOrZero(e.target.value) })
                        }
                        className="mt-1 w-full px-3 py-2 bg-white border border-[#E5E7EB] rounded-lg font-mono"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[#5F6368]">Bukaan Dinding (m²)</span>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        value={spec.wallOpeningAreaM2}
                        onChange={(e) =>
                          setSpec({ ...spec, wallOpeningAreaM2: formatIdNumberOrZero(e.target.value) })
                        }
                        className="mt-1 w-full px-3 py-2 bg-white border border-[#E5E7EB] rounded-lg font-mono"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Optional Cost Percentages */}
              <div className="space-y-2 pt-3 border-t border-[#E5E7EB]">
                <div className="font-semibold text-[#202124]">
                  Overhead, Profit &amp; Pajak (Opsional — default 0%)
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {([
                    ['overhead', 'Overhead (%)'],
                    ['profit', 'Profit (%)'],
                    ['tax', 'PPN (%)'],
                  ] as const).map(([key, label]) => (
                    <label key={key} className="block">
                      <span className="text-[#5F6368]">{label}</span>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={spec.costSettings[key].value}
                        onChange={(e) =>
                          setSpec({
                            ...spec,
                            costSettings: {
                              ...spec.costSettings,
                              [key]: {
                                ...spec.costSettings[key],
                                mode: 'percent',
                                value: formatIdNumberOrZero(e.target.value),
                              },
                            },
                          })
                        }
                        className="mt-1 w-full px-3 py-2 bg-white border border-[#E5E7EB] rounded-lg font-mono"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="font-semibold">Catatan Tambahan</span>
                <textarea
                  rows={2}
                  value={spec.notes}
                  onChange={(e) => setSpec({ ...spec, notes: e.target.value })}
                  placeholder="Catatan spesifikasi singkat (opsional)"
                  className="mt-1 w-full px-3 py-2 bg-white border border-[#E5E7EB] rounded-lg text-sm"
                />
              </label>

              {/* Optional AI WBS Checklist & Save Template */}
              <div className="pt-3 border-t border-[#E5E7EB] flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={handleSaveAsTemplate}>
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Simpan Template Pribadi</span>
                </Button>
                <Button variant="secondary" size="sm" onClick={handleAskAiWbs} disabled={aiLoading}>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{aiLoading ? 'Menganalisis...' : 'Saran Checklist WBS (AI)'}</span>
                </Button>
              </div>

              {aiError && <p className="text-xs text-[#DC2626]">{aiError}</p>}
              {aiResult && (
                <div className="bg-white border border-[#E5E7EB] rounded-lg p-3 space-y-2">
                  <div>
                    <strong>Klasifikasi:</strong> {aiResult.classification} ({aiResult.complexityLevel})
                  </div>
                  {aiResult.engineeringWarnings.length > 0 && (
                    <div className="text-[#92400E]">
                      <strong>Catatan:</strong> {aiResult.engineeringWarnings.join(' · ')}
                    </div>
                  )}
                  <div className="grid sm:grid-cols-2 gap-2">
                    {aiResult.suggestedGroups.map((g) => (
                      <div key={g.code} className="bg-[#F9FAFB] border border-[#E5E7EB] rounded p-2">
                        <div className="font-semibold">{g.code}. {g.name}</div>
                        <ul className="list-disc list-inside text-[11px] text-[#5F6368] mt-1">
                          {g.items.slice(0, 4).map((it, idx) => (
                            <li key={idx}>{it.name} ({it.unit})</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Submit Footer */}
        <div className="pt-5 border-t border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-[11px] text-[#5F6368]">
            Seluruh item, volume, dan harga dapat diubah bebas di editor setelah draft dibuat.
          </p>
          <Button type="submit" variant="primary" size="lg" disabled={generating}>
            <span>{generating ? 'Menghitung...' : 'Generate Draft RAB'}</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </form>
    </DashboardLayout>
  );
}
