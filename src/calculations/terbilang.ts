const SATUAN = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];

function terbilangRaw(nilai: number): string {
  const n = Math.floor(Math.abs(nilai));
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${terbilangRaw(n - 10)} Belas`;
  if (n < 100) return `${terbilangRaw(Math.floor(n / 10))} Puluh ${terbilangRaw(n % 10)}`.trim();
  if (n < 200) return `Seratus ${terbilangRaw(n - 100)}`.trim();
  if (n < 1000) return `${terbilangRaw(Math.floor(n / 100))} Ratus ${terbilangRaw(n % 100)}`.trim();
  if (n < 2000) return `Seribu ${terbilangRaw(n - 1000)}`.trim();
  if (n < 1_000_000) return `${terbilangRaw(Math.floor(n / 1000))} Ribu ${terbilangRaw(n % 1000)}`.trim();
  if (n < 1_000_000_000) return `${terbilangRaw(Math.floor(n / 1_000_000))} Juta ${terbilangRaw(n % 1_000_000)}`.trim();
  if (n < 1_000_000_000_000) return `${terbilangRaw(Math.floor(n / 1_000_000_000))} Miliar ${terbilangRaw(n % 1_000_000_000)}`.trim();
  return `${terbilangRaw(Math.floor(n / 1_000_000_000_000))} Triliun ${terbilangRaw(n % 1_000_000_000_000)}`.trim();
}

export function terbilangRupiah(amount: number): string {
  if (!Number.isFinite(amount) || amount === 0) return 'Nol Rupiah';
  const prefix = amount < 0 ? 'Minus ' : '';
  return `${prefix}${terbilangRaw(Math.round(amount)).replace(/\s+/g, ' ').trim()} Rupiah`;
}
