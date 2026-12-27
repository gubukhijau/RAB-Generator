import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calculator,
  Check,
  Database,
  FileSpreadsheet,
  HardDrive,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { formatIDR } from '../../calculations/format';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../contexts/AuthContext';
import { getReferenceAhsp, getReferencePlans } from '../../database/seedCentralData';
import { listSubscriptionPlans } from '../../services/cloudService';
import type { SubscriptionPlan } from '../../types';

export function LandingPage() {
  const { firebaseUser, isAdmin } = useAuth();
  const [plans, setPlans] = useState<SubscriptionPlan[]>(getReferencePlans());

  useEffect(() => {
    listSubscriptionPlans(20)
      .then((res) => {
        const active = res.filter((p) => p.active);
        if (active.length > 0) setPlans(active);
      })
      .catch(() => undefined);
  }, []);

  // Deterministic preview directly derived from the actual reference AHSP items (no fabricated totals)
  const previewRows = useMemo(() => {
    const ref = getReferenceAhsp();
    const picks = [
      { code: 'A.2.3.1.1', vol: 24 },
      { code: 'A.3.2.1.2', vol: 18 },
      { code: 'A.4.4.1.9', vol: 112 },
      { code: 'A.4.4.3.35', vol: 72 },
      { code: 'A.4.5.2.1', vol: 94 },
    ];
    return picks
      .map((pick) => {
        const ahsp = ref.find((a) => a.code === pick.code);
        if (!ahsp) return null;
        const unitPrice = ahsp.components.reduce((sum, c) => sum + c.coefficient * c.unitPrice, 0);
        return {
          code: ahsp.code,
          name: ahsp.name,
          volume: pick.vol,
          unit: ahsp.unit,
          unitPrice,
          total: unitPrice * pick.vol,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
  }, []);

  const previewSubtotal = previewRows.reduce((s, r) => s + r.total, 0);

  return (
    <div className="min-h-screen bg-white text-[#202124]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[#B9F34A] text-[#202124] flex items-center justify-center">
              <Calculator className="w-4 h-4" />
            </div>
            <span className="font-bold text-sm tracking-tight text-[#202124] whitespace-nowrap">
              RAB GENERATOR
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5F6368]">
            <a href="#fitur" className="hover:text-[#202124] whitespace-nowrap">Fitur</a>
            <a href="#cara-kerja" className="hover:text-[#202124] whitespace-nowrap">Cara Kerja</a>
            <a href="#harga" className="hover:text-[#202124] whitespace-nowrap">Harga</a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {firebaseUser ? (
              <Link to={isAdmin ? '/admin' : '/app'}>
                <Button variant="primary" size="sm">
                  <span>{isAdmin ? 'Panel Admin' : 'Buka Workspace'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/masuk" className="hidden sm:inline-flex">
                  <Button variant="ghost" size="sm">Masuk</Button>
                </Link>
                <Link to="/masuk">
                  <Button variant="primary" size="sm">Mulai Gratis</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Split */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#5F6368]">
              Smart Budget Planning · Berbasis AHSP
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-[#202124]">
              Susun RAB Konstruksi yang Presisi, Cepat, dan Terukur.
            </h1>
            <p className="text-base text-[#5F6368] leading-relaxed max-w-xl">
              Masukkan dimensi proyek, pilih spesifikasi dan metode perhitungan (Otomatis, Manual, atau Hybrid), lalu hasilkan dokumen RAB siap cetak PDF A4 dan ExcelJS 7 sheet berformula langsung dari database harga Anda.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to={firebaseUser ? (isAdmin ? '/admin' : '/app') : '/masuk'}>
                <Button variant="primary" size="lg">
                  <span>Coba Gratis 14 Hari</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <a href="#harga">
                <Button variant="secondary" size="lg">Lihat Paket Langganan</Button>
              </a>
            </div>
            <div className="pt-2 text-xs text-[#5F6368] flex flex-wrap gap-x-3 gap-y-1">
              <span>Perhitungan deterministik</span>
              <span>·</span>
              <span>Database lokal offline per akun</span>
              <span>·</span>
              <span>Ekspor PDF A4 &amp; ExcelJS</span>
            </div>
          </div>

          {/* Deterministic Sample Ledger Preview */}
          <div className="lg:col-span-6">
            <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 bg-[#F4F5F6] border-b border-[#E5E7EB] flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-bold text-[#202124]">Contoh Rekapitulasi AHSP Referensi</div>
                  <div className="text-[11px] text-[#5F6368] mt-0.5">Kalkulasi otomatis dari komponen material, upah &amp; alat</div>
                </div>
                <div className="text-right font-mono text-[11px] text-[#5F6368]">IDR</div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b border-[#E5E7EB] text-[#5F6368] bg-white">
                    <tr>
                      <th className="text-left px-4 py-2.5 font-semibold">Uraian Pekerjaan</th>
                      <th className="text-right px-3 py-2.5 font-semibold">Vol</th>
                      <th className="text-right px-3 py-2.5 font-semibold">Harga Sat.</th>
                      <th className="text-right px-4 py-2.5 font-semibold">Jumlah</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {previewRows.map((row) => (
                      <tr key={row.code}>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-[#202124]">{row.name}</div>
                          <div className="font-mono text-[11px] text-[#5F6368]">{row.code}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                          {row.volume} {row.unit}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-[#5F6368]">
                          {formatIDR(row.unitPrice)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold whitespace-nowrap text-[#202124]">
                          {formatIDR(row.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-[#F4F5F6] border-t border-[#E5E7EB]">
                    <tr>
                      <td colSpan={3} className="px-4 py-3 font-bold text-[#202124]">
                        Subtotal Contoh (5 Item Referensi)
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-[#202124] whitespace-nowrap">
                        {formatIDR(previewSubtotal)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div className="px-5 py-3 text-[11px] text-[#5F6368] border-t border-[#E5E7EB]">
                Angka di atas dihitung langsung dari koefisien AHSP referensi sistem. Anda dapat menyesuaikan seluruh harga satuan di database pribadi.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section id="fitur" className="bg-[#F4F5F6] border-y border-[#E5E7EB] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#202124]">
              Dirancang untuk Akurasi Kerja Estimator &amp; Kontraktor
            </h2>
            <p className="text-sm text-[#5F6368] mt-2 leading-relaxed">
              Seluruh kalkulasi berbasis formula eksplisit dan database nyata tanpa harga tebakan.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: Calculator,
                title: 'Otomatis, Manual & Hybrid',
                desc: 'Bangun rincian pekerjaan dari dimensi bangunan, input item manual, atau kombinasi AHSP pusat dan harga lokal Anda.',
              },
              {
                icon: Database,
                title: 'Database AHSP & Sumber Daya',
                desc: 'Akses referensi material, tenaga kerja, peralatan, dan koefisien AHSP. Salin dan modifikasi di database pribadi tanpa mengubah master.',
              },
              {
                icon: HardDrive,
                title: 'Offline & Privat per Akun',
                desc: 'Proyek dan dokumen RAB disimpan di IndexedDB khusus akun pada browser Anda—tidak otomatis diunggah ke Admin dan tidak hilang saat logout.',
              },
              {
                icon: FileSpreadsheet,
                title: 'Ekspor PDF A4 & ExcelJS 7 Sheet',
                desc: 'Cetak PDF profesional lengkap dengan terbilang Rupiah, serta workbook Excel dengan formula aktif pada setiap sheet rekapitulasi.',
              },
              {
                icon: Layers,
                title: 'Template Kustom & Multi-Kategori',
                desc: 'Mendukung rumah tinggal, renovasi, ruko, gedung kantor, gudang, jalan, drainase, hingga pengadaan umum.',
              },
              {
                icon: ShieldCheck,
                title: 'Backup JSON & Kontrol Biaya Transparan',
                desc: 'Ekspor dan pulihkan seluruh database lokal kapan saja. Overhead, profit, kontinjensi, dan pajak hanya dihitung jika Anda mengisinya.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-3">
                  <div className="w-10 h-10 rounded-lg bg-[#F4F5F6] border border-[#E5E7EB] flex items-center justify-center text-[#202124]">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-[#202124]">{item.title}</h3>
                  <p className="text-xs text-[#5F6368] leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="cara-kerja" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#202124]">
            Tiga Langkah Menuju Dokumen RAB Lengkap
          </h2>
        </div>
        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              step: '01',
              title: 'Masukkan Dimensi & Spesifikasi',
              desc: 'Isi panjang, lebar, jumlah lantai, tinggi dinding, jenis pondasi, atap, serta kategori proyek. Bagian yang memerlukan input gambar kerja akan ditandai jelas.',
            },
            {
              step: '02',
              title: 'Sesuaikan Volume & Harga Satuan',
              desc: 'Tinjau kelompok pekerjaan yang terbentuk otomatis, ganti koefisien atau harga material sesuai wilayah proyek, dan atur biaya tambahan bila diperlukan.',
            },
            {
              step: '03',
              title: 'Simpan Offline & Ekspor Dokumen',
              desc: 'Seluruh revisi tersimpan di database lokal perangkat Anda. Unduh dokumen PDF A4, ExcelJS 7 sheet berformula, atau cadangan JSON.',
            },
          ].map((s) => (
            <div key={s.step} className="space-y-2.5 pt-4 border-t border-[#202124]">
              <div className="font-mono text-xs font-bold text-[#5F6368]">LANGKAH {s.step}</div>
              <h3 className="text-lg font-bold text-[#202124]">{s.title}</h3>
              <p className="text-sm text-[#5F6368] leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="harga" className="bg-[#F4F5F6] border-t border-[#E5E7EB] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#202124]">
              Paket Langganan Fleksibel
            </h2>
            <p className="text-sm text-[#5F6368] mt-2">
              Mulai dari Free Trial 14 hari. Seluruh harga dan fitur dikelola transparan dari panel platform.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {plans.map((p) => {
              const hasPromo = Boolean(p.promoPrice && p.promoPrice < p.price);
              const displayPrice = hasPromo ? p.promoPrice! : p.price;
              return (
                <div
                  key={p.id}
                  className={`bg-white rounded-2xl p-6 flex flex-col border ${
                    p.recommended ? 'border-[#202124]' : 'border-[#E5E7EB]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-base font-bold text-[#202124]">{p.name}</h3>
                    {p.recommended && (
                      <span className="text-[11px] font-bold uppercase tracking-wide text-[#202124]">
                        Populer
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#5F6368] mt-1.5 min-h-[36px] leading-relaxed">
                    {p.description}
                  </p>
                  <div className="mt-4 mb-5">
                    {hasPromo && (
                      <div className="font-mono text-xs text-[#5F6368] line-through tabular-nums">
                        {formatIDR(p.price)}
                      </div>
                    )}
                    <div className="font-mono text-2xl font-bold text-[#202124] tabular-nums">
                      {displayPrice === 0 ? 'Gratis' : formatIDR(displayPrice)}
                    </div>
                    <div className="text-[11px] text-[#5F6368] mt-0.5">
                      Masa aktif {p.durationDays} hari
                    </div>
                  </div>
                  <ul className="space-y-2 text-xs text-[#202124] flex-1 mb-6">
                    {(p.features || []).map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                  <Link to="/masuk" className="w-full">
                    <Button
                      variant={p.recommended ? 'primary' : 'secondary'}
                      size="sm"
                      className="w-full"
                    >
                      {displayPrice === 0 ? 'Mulai Uji Coba' : `Pilih ${p.name}`}
                    </Button>
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white border-t border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5F6368]">
          <div className="font-semibold text-[#202124]">RAB GENERATOR · Sapa RAB Pro</div>
          <div>Perhitungan berbasis database pengguna. Verifikasi gambar kerja &amp; harga lokal sebelum pelaksanaan.</div>
        </div>
      </footer>
    </div>
  );
}
