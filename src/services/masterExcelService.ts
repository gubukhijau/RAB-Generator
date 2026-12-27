import ExcelJS from 'exceljs';
import { generateId } from '../calculations/format';
import type { MasterResource } from '../types';

export async function exportMasterResourcesToExcel(resources: MasterResource[], sheetTitle: string, filename: string): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheetTitle.slice(0, 31));
  ws.columns = [
    { header: 'Kode', width: 14 }, { header: 'Nama Item', width: 42 }, { header: 'Kategori', width: 24 },
    { header: 'Satuan', width: 12 }, { header: 'Harga Satuan', width: 18 }, { header: 'Sumber', width: 32 }, { header: 'Versi', width: 10 },
  ];
  ws.getRow(1).eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF202124' } }; c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; });
  resources.forEach((r) => {
    const row = ws.addRow([r.code, r.name, r.category, r.unit, r.price, r.source || '', r.version]);
    row.getCell(5).numFmt = '"Rp"#,##0';
  });
  const buffer = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function parseMasterResourcesFromExcel(file: File): Promise<MasterResource[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const ws = wb.worksheets[0];
  if (!ws) throw new Error('File Excel tidak memiliki worksheet.');
  const parsed: MasterResource[] = [];
  const now = new Date().toISOString();
  ws.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const code = String(row.getCell(1).value ?? '').trim();
    const name = String(row.getCell(2).value ?? '').trim();
    const category = String(row.getCell(3).value ?? 'Umum').trim() || 'Umum';
    const unit = String(row.getCell(4).value ?? 'unit').trim() || 'unit';
    const priceRaw = Number(row.getCell(5).value ?? 0);
    const source = String(row.getCell(6).value ?? 'Import Excel').trim();
    const versionRaw = Number(row.getCell(7).value ?? 1);
    if (!code || !name || !Number.isFinite(priceRaw) || priceRaw < 0) return;
    parsed.push({
      id: generateId('res'),
      code: code.slice(0, 40),
      name: name.slice(0, 180),
      category: category.slice(0, 80),
      unit: unit.slice(0, 30),
      price: Math.round(priceRaw),
      source: source.slice(0, 160),
      version: Number.isFinite(versionRaw) && versionRaw >= 1 ? Math.round(versionRaw) : 1,
      updatedAt: now,
    });
  });
  if (!parsed.length) throw new Error('Tidak ada baris data valid.');
  return parsed;
}
