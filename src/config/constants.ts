export const BOOTSTRAP_ADMIN_EMAIL = 'tutorial.cs4@gmail.com';
export const APP_NAME = 'RAB GENERATOR';
export const APP_VERSION = '1.0.0';
export const BACKUP_SCHEMA_VERSION = '1.0';

export const DEFAULT_SITE_SETTINGS = {
  appName: 'RAB GENERATOR',
  companyName: 'Sapa RAB Pro Indonesia',
  tagline: 'Perencanaan Anggaran Biaya Presisi & Terukur',
  logoUrl: '',
  faviconUrl: '',
  email: 'support@rabgenerator.id',
  whatsapp: '+62 812-0000-0000',
  address: 'Jakarta, Indonesia',
  supportHours: 'Senin - Jumat, 09:00 - 17:00 WIB',
};

export const DEFAULT_SEO_SETTINGS = {
  metaTitle: 'RAB GENERATOR — Smart Budget Planning SaaS',
  metaDescription:
    'Buat Rencana Anggaran Biaya (RAB) otomatis berbasis dimensi proyek, spesifikasi bangunan, dan database AHSP. Simpan offline dan ekspor ke PDF atau ExcelJS.',
  keywords: 'RAB, Rencana Anggaran Biaya, AHSP, kalkulator konstruksi, estimator bangunan, SaaS',
  ogImageUrl: '',
  sitemapEnabled: true,
  robotsPolicy: 'index, follow',
};

export const DEFAULT_RAB_SETTINGS = {
  currency: 'IDR',
  roundingStep: 100,
  defaultOverheadPct: 0,
  defaultProfitPct: 0,
  defaultContingencyPct: 0,
  defaultTaxPct: 0,
  numberingFormat: 'RAB/{YEAR}/{MONTH}/{SEQ}',
  footerNote: 'Perhitungan mengacu pada volume dan database harga yang dipilih pengguna. Verifikasi struktur & harga lokal sebelum pelaksanaan.',
  signatureLeftLabel: 'Disusun Oleh',
  signatureRightLabel: 'Disetujui Oleh',
};

export const DEFAULT_SYSTEM_SETTINGS = {
  maintenanceMode: false,
  registrationEnabled: true,
  defaultPlanId: 'free-trial',
  defaultTrialDays: 14,
  dbVersion: 1,
};

export const DEFAULT_TRIPAY_PUBLIC_SETTINGS = {
  mode: 'production' as 'sandbox' | 'production',
  merchantCodeDisplay: '',
  enabledChannels: ['BRIVA', 'BNIVA', 'MANDIRIVA', 'QRIS', 'ALFAMART', 'INDOMARET'],
  instructionsNote: 'Kredensial API Key & Private Key dikelola hanya melalui environment variable server.',
};

export const WORK_GROUPS_ORDER = [
  'A. Pekerjaan Persiapan',
  'B. Pekerjaan Tanah',
  'C. Pekerjaan Pondasi',
  'D. Pekerjaan Struktur Beton',
  'E. Pekerjaan Dinding & Pasangan',
  'F. Pekerjaan Atap',
  'G. Pekerjaan Pintu & Jendela',
  'H. Pekerjaan Lantai',
  'I. Pekerjaan Plesteran & Acian',
  'J. Pekerjaan Pengecatan',
  'K. Pekerjaan Plafon',
  'L. Pekerjaan Plumbing & Air',
  'M. Pekerjaan Elektrikal',
  'N. Pekerjaan Sanitair',
  'O. Pekerjaan Finishing',
  'P. Pekerjaan Tambahan',
];

export const COMMON_UNITS = ['m²', 'm³', 'm¹', 'kg', 'buah', 'unit', 'titik', 'set', 'ls', 'OH', 'zak', 'batang', 'lembar', 'kaleng', 'truk'];
