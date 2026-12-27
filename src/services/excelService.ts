import ExcelJS from 'exceljs';
import { formatDateID } from '../calculations/format';
import { terbilangRupiah } from '../calculations/terbilang';
import type { RabDocument, RabGroup, RabItem, ResourceType } from '../types';

const FONT_NAME = 'Calibri';
const IDR_FORMAT = '"Rp "#,##0';
const QTY_FORMAT = '#,##0.00';
const COEF_FORMAT = '#,##0.0000';
const PCT_FORMAT = '0.0%';

const COLOR = {
  charcoal: 'FF202124',
  charcoalSoft: 'FF374151',
  lime: 'FFB9F34A',
  limeSoft: 'FFF2FCE0',
  grayBg: 'FFF4F5F6',
  zebraBg: 'FFFAFAFB',
  border: 'FFE5E7EB',
  borderStrong: 'FFCBD5E1',
  muted: 'FF5F6368',
  white: 'FFFFFFFF',
  warnText: 'FF92400E',
  warnBg: 'FFFFFBEB',
};

const fillSolid = (argb: string): ExcelJS.Fill => ({
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb },
});

const thinBorderAll = (argb = COLOR.border): Partial<ExcelJS.Borders> => ({
  top: { style: 'thin', color: { argb } },
  bottom: { style: 'thin', color: { argb } },
  left: { style: 'thin', color: { argb } },
  right: { style: 'thin', color: { argb } },
});

const horizontalBorder = (
  topColor = COLOR.border,
  bottomColor = COLOR.border,
  bottomStyle: ExcelJS.BorderStyle = 'thin',
  topStyle: ExcelJS.BorderStyle = 'thin'
): Partial<ExcelJS.Borders> => ({
  top: { style: topStyle, color: { argb: topColor } },
  bottom: { style: bottomStyle, color: { argb: bottomColor } },
});

function applySheetChrome(
  ws: ExcelJS.Worksheet,
  opts: {
    landscape?: boolean;
    frozenHeaderRow?: number;
    tabColor?: string;
    docNumber: string;
    sheetTitle: string;
  }
) {
  ws.properties.tabColor = { argb: opts.tabColor || COLOR.charcoal };
  ws.views = [
    {
      showGridLines: false,
      ...(opts.frozenHeaderRow ? { state: 'frozen' as const, ySplit: opts.frozenHeaderRow } : {}),
    },
  ];
  ws.pageSetup = {
    paperSize: 9, // A4
    orientation: opts.landscape ? 'landscape' : 'portrait',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    horizontalCentered: true,
    margins: {
      left: 0.45,
      right: 0.45,
      top: 0.55,
      bottom: 0.55,
      header: 0.25,
      footer: 0.25,
    },
  };
  ws.headerFooter = {
    oddFooter: `&L&8&"Calibri"${opts.docNumber} · ${opts.sheetTitle}&R&8&"Calibri"Halaman &P dari &N`,
  };
}

function addBrandBanner(
  ws: ExcelJS.Worksheet,
  colCount: number,
  opts: {
    companyName: string;
    title: string;
    subtitle: string;
    metaRight?: string;
  }
): number {
  // Row 1: Thin accent strip (Lime on left, Charcoal across rest)
  const strip = ws.addRow(Array(colCount).fill(''));
  strip.height = 5;
  for (let c = 1; c <= colCount; c += 1) {
    strip.getCell(c).fill = fillSolid(c === 1 ? COLOR.lime : COLOR.charcoal);
  }

  // Row 2: Company eyebrow + doc number
  const r2 = ws.addRow(Array(colCount).fill(''));
  r2.height = 18;
  r2.getCell(1).value = opts.companyName.toUpperCase();
  r2.getCell(1).font = { name: FONT_NAME, size: 8.5, bold: true, color: { argb: COLOR.muted } };
  r2.getCell(1).alignment = { vertical: 'bottom', horizontal: 'left' };
  if (colCount > 2) ws.mergeCells(r2.number, 1, r2.number, colCount - 1);
  if (opts.metaRight && colCount >= 2) {
    const rightCell = r2.getCell(colCount);
    rightCell.value = opts.metaRight;
    rightCell.font = { name: FONT_NAME, size: 8.5, bold: true, color: { argb: COLOR.charcoal } };
    rightCell.alignment = { vertical: 'bottom', horizontal: 'right' };
  }

  // Row 3: Sheet Title
  const r3 = ws.addRow(Array(colCount).fill(''));
  r3.height = 28;
  r3.getCell(1).value = opts.title;
  r3.getCell(1).font = { name: FONT_NAME, size: 15, bold: true, color: { argb: COLOR.charcoal } };
  r3.getCell(1).alignment = { vertical: 'middle', horizontal: 'left' };
  if (colCount >= 2) ws.mergeCells(r3.number, 1, r3.number, colCount);

  // Row 4: Subtitle
  const r4 = ws.addRow(Array(colCount).fill(''));
  r4.height = 18;
  r4.getCell(1).value = opts.subtitle;
  r4.getCell(1).font = { name: FONT_NAME, size: 9, color: { argb: COLOR.muted } };
  r4.getCell(1).alignment = { vertical: 'top', horizontal: 'left' };
  if (colCount >= 2) ws.mergeCells(r4.number, 1, r4.number, colCount);
  for (let c = 1; c <= colCount; c += 1) {
    r4.getCell(c).border = { bottom: { style: 'thin', color: { argb: COLOR.border } } };
  }

  // Row 5: Breathing spacer
  const spacer = ws.addRow(Array(colCount).fill(''));
  spacer.height = 10;

  return spacer.number;
}

function styleTableHeaderRow(row: ExcelJS.Row, alignments: ExcelJS.Alignment['horizontal'][]) {
  row.height = 28;
  row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    cell.fill = fillSolid(COLOR.charcoal);
    cell.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: COLOR.white } };
    cell.alignment = {
      vertical: 'middle',
      horizontal: alignments[colNumber - 1] || 'left',
      wrapText: true,
    };
    cell.border = {
      top: { style: 'thin', color: { argb: COLOR.charcoal } },
      bottom: { style: 'medium', color: { argb: COLOR.lime } },
      left: { style: 'thin', color: { argb: COLOR.charcoalSoft } },
      right: { style: 'thin', color: { argb: COLOR.charcoalSoft } },
    };
  });
}

function resourceTypeLabel(type: ResourceType): string {
  switch (type) {
    case 'material':
      return 'Material';
    case 'labor':
      return 'Tenaga Kerja';
    case 'equipment':
      return 'Peralatan';
    default:
      return type;
  }
}

function estimateRowHeight(text: string, charsPerLine: number, baseHeight = 22): number {
  if (!text) return baseHeight;
  const lines = text
    .split('\n')
    .reduce((sum, part) => sum + Math.max(1, Math.ceil(part.length / charsPerLine)), 0);
  return Math.max(baseHeight, lines * 14 + 8);
}

function buildSafeFilename(rab: RabDocument): string {
  const safeTitle = (rab.title || 'RAB').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'RAB';
  const safeDocNo = (rab.documentNumber || 'DOC').replace(/[^a-zA-Z0-9_-]/g, '-');
  return `${safeTitle}_${safeDocNo}.xlsx`;
}

export async function exportRabToExcel(
  rab: RabDocument,
  groups: RabGroup[],
  items: RabItem[],
  companyName = 'RAB GENERATOR'
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  wb.creator = companyName;
  wb.created = new Date();
  wb.modified = new Date();

  const sortedGroups = [...groups].sort((a, b) => a.sortOrder - b.sortOrder);
  const docSubtitle = `${rab.title || 'Dokumen RAB'}  ·  ${rab.location || 'Lokasi belum diisi'}  ·  ${formatDateID(rab.date)}`;

  // ---------------------------------------------------------------------------
  // 1. INFORMASI PROYEK (Executive Cover Sheet)
  // ---------------------------------------------------------------------------
  const wsInfo = wb.addWorksheet('1. Informasi Proyek');
  wsInfo.columns = [
    { width: 26 },
    { width: 22 },
    { width: 22 },
    { width: 24 },
  ];
  applySheetChrome(wsInfo, {
    landscape: false,
    tabColor: COLOR.lime,
    docNumber: rab.documentNumber,
    sheetTitle: 'Informasi Proyek',
  });
  addBrandBanner(wsInfo, 4, {
    companyName,
    title: 'RINGKASAN PROYEK & RAB',
    subtitle: 'Dokumen Rencana Anggaran Biaya terstruktur dengan formula otomatis antar sheet.',
    metaRight: rab.documentNumber,
  });

  // KPI Highlight Strip (4 clean cards)
  const kpiLabels = wsInfo.addRow([
    'TOTAL ANGGARAN (DIBULATKAN)',
    'BIAYA LANGSUNG',
    'JUMLAH ITEM',
    'METODE HITUNG',
  ]);
  kpiLabels.height = 17;
  const kpiValues = wsInfo.addRow([
    rab.roundedTotal || 0,
    rab.directCost || 0,
    items.length,
    (rab.calculationMethod || 'automatic').toUpperCase(),
  ]);
  kpiValues.height = 30;
  for (let c = 1; c <= 4; c += 1) {
    const lc = kpiLabels.getCell(c);
    const vc = kpiValues.getCell(c);
    const isHighlight = c === 1;
    const bg = isHighlight ? COLOR.limeSoft : COLOR.grayBg;
    lc.fill = fillSolid(bg);
    vc.fill = fillSolid(bg);
    lc.font = { name: FONT_NAME, size: 7.5, bold: true, color: { argb: isHighlight ? COLOR.charcoal : COLOR.muted } };
    lc.alignment = { vertical: 'bottom', horizontal: 'left', indent: 1 };
    lc.border = {
      top: { style: isHighlight ? 'medium' : 'thin', color: { argb: isHighlight ? COLOR.charcoal : COLOR.border } },
      left: { style: 'thin', color: { argb: COLOR.border } },
      right: { style: 'thin', color: { argb: COLOR.border } },
    };
    vc.font = { name: FONT_NAME, size: c <= 2 ? 12 : 11, bold: true, color: { argb: COLOR.charcoal } };
    vc.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    vc.border = {
      bottom: { style: 'thin', color: { argb: isHighlight ? COLOR.charcoal : COLOR.border } },
      left: { style: 'thin', color: { argb: COLOR.border } },
      right: { style: 'thin', color: { argb: COLOR.border } },
    };
  }
  kpiValues.getCell(1).numFmt = IDR_FORMAT;
  kpiValues.getCell(2).numFmt = IDR_FORMAT;
  kpiValues.getCell(3).numFmt = '#,##0" item"';

  const gap1 = wsInfo.addRow([]);
  gap1.height = 14;

  // Section Header
  const secInfo = wsInfo.addRow(['DETAIL PROYEK & DOKUMEN', '', '', '']);
  wsInfo.mergeCells(secInfo.number, 1, secInfo.number, 4);
  secInfo.height = 24;
  for (let c = 1; c <= 4; c += 1) {
    secInfo.getCell(c).fill = fillSolid(COLOR.charcoal);
    secInfo.getCell(c).border = { bottom: { style: 'medium', color: { argb: COLOR.lime } } };
  }
  secInfo.getCell(1).font = { name: FONT_NAME, size: 9, bold: true, color: { argb: COLOR.white } };
  secInfo.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  const metaRows: [string, string][] = [
    ['Nomor Dokumen', rab.documentNumber || '-'],
    ['Nama Proyek', rab.title || '-'],
    ['Pemilik Proyek / Klien', rab.projectOwner || '-'],
    ['Lokasi Proyek', rab.location || '-'],
    ['Tanggal Dokumen', formatDateID(rab.date)],
    ['Disusun Oleh', rab.preparedBy || '-'],
    ['Metode Perhitungan', (rab.calculationMethod || 'automatic').toUpperCase()],
    ['Versi Dokumen', `v${rab.version || 1}`],
    ['Mata Uang', rab.currency || 'IDR'],
    ['Catatan Dokumen', rab.notes?.trim() || '-'],
  ];

  metaRows.forEach(([label, val], idx) => {
    const r = wsInfo.addRow([label, val, '', '']);
    wsInfo.mergeCells(r.number, 2, r.number, 4);
    r.height = estimateRowHeight(val, 62, 22);
    const bg = idx % 2 === 1 ? COLOR.zebraBg : COLOR.white;
    r.getCell(1).font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: COLOR.muted } };
    r.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    r.getCell(1).fill = fillSolid(COLOR.grayBg);
    for (let c = 2; c <= 4; c += 1) {
      r.getCell(c).font = { name: FONT_NAME, size: 9.5, bold: idx === 1, color: { argb: COLOR.charcoal } };
      r.getCell(c).alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 };
      r.getCell(c).fill = fillSolid(bg);
    }
    for (let c = 1; c <= 4; c += 1) {
      r.getCell(c).border = horizontalBorder(COLOR.border, COLOR.border);
    }
  });

  // Terbilang Box
  const gap2 = wsInfo.addRow([]);
  gap2.height = 12;
  const terbilangText = terbilangRupiah(rab.roundedTotal || 0);
  const tbRow = wsInfo.addRow(['TERBILANG', terbilangText, '', '']);
  wsInfo.mergeCells(tbRow.number, 2, tbRow.number, 4);
  tbRow.height = estimateRowHeight(terbilangText, 58, 28);
  tbRow.getCell(1).font = { name: FONT_NAME, size: 8.5, bold: true, color: { argb: COLOR.charcoal } };
  tbRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  tbRow.getCell(2).font = { name: FONT_NAME, size: 9.5, italic: true, bold: true, color: { argb: COLOR.charcoal } };
  tbRow.getCell(2).alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 };
  for (let c = 1; c <= 4; c += 1) {
    tbRow.getCell(c).fill = fillSolid(COLOR.limeSoft);
    tbRow.getCell(c).border = thinBorderAll(COLOR.charcoal);
  }

  // Sheet Guide Table
  const gap3 = wsInfo.addRow([]);
  gap3.height = 16;
  const guideHdr = wsInfo.addRow(['DAFTAR ISI WORKBOOK', '', '', '']);
  wsInfo.mergeCells(guideHdr.number, 1, guideHdr.number, 4);
  guideHdr.height = 22;
  guideHdr.getCell(1).font = { name: FONT_NAME, size: 8.5, bold: true, color: { argb: COLOR.muted } };
  guideHdr.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  for (let c = 1; c <= 4; c += 1) {
    guideHdr.getCell(c).border = { bottom: { style: 'thin', color: { argb: COLOR.borderStrong } } };
  }
  [
    ['2. RAB Detail', 'Rincian kelompok & item pekerjaan lengkap dengan formula volume × harga satuan'],
    ['3. Analisa AHSP', 'Breakdown koefisien material, tenaga kerja, dan peralatan per item pekerjaan'],
    ['4. Kebutuhan Material', 'Rekap total kuantitas & biaya seluruh material dari analisa AHSP'],
    ['5. Kebutuhan Tenaga Kerja', 'Rekap total hari orang (OH) & biaya upah tenaga kerja'],
    ['6. Kebutuhan Peralatan', 'Rekap total jam/unit & biaya sewa peralatan kerja'],
    ['7. Rekapitulasi', 'Ringkasan biaya per kelompok, bobot (%), overhead/profit/PPN & total akhir'],
  ].forEach(([sheetName, desc]) => {
    const r = wsInfo.addRow([sheetName, desc, '', '']);
    wsInfo.mergeCells(r.number, 2, r.number, 4);
    r.height = 19;
    r.getCell(1).font = { name: FONT_NAME, size: 9, bold: true, color: { argb: COLOR.charcoal } };
    r.getCell(1).alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    r.getCell(2).font = { name: FONT_NAME, size: 9, color: { argb: COLOR.muted } };
    r.getCell(2).alignment = { vertical: 'middle', horizontal: 'left' };
    for (let c = 1; c <= 4; c += 1) {
      r.getCell(c).border = { bottom: { style: 'thin', color: { argb: COLOR.border } } };
    }
  });

  // ---------------------------------------------------------------------------
  // 2. RAB DETAIL
  // ---------------------------------------------------------------------------
  const wsRab = wb.addWorksheet('2. RAB Detail');
  wsRab.columns = [
    { width: 10 }, // Kode
    { width: 46 }, // Uraian
    { width: 13 }, // Volume
    { width: 10 }, // Satuan
    { width: 19 }, // Harga Satuan
    { width: 21 }, // Total Harga
    { width: 22 }, // Ref AHSP / Catatan
  ];
  const rabLastBanner = addBrandBanner(wsRab, 7, {
    companyName,
    title: 'RINCIAN ANGGARAN BIAYA (RAB)',
    subtitle: docSubtitle,
    metaRight: rab.documentNumber,
  });

  const rabHeaderRow = wsRab.addRow([
    'Kode',
    'Uraian Pekerjaan',
    'Volume',
    'Satuan',
    'Harga Satuan',
    'Total Harga',
    'Ref. AHSP / Catatan',
  ]);
  styleTableHeaderRow(rabHeaderRow, ['center', 'left', 'right', 'center', 'right', 'right', 'left']);
  applySheetChrome(wsRab, {
    landscape: true,
    frozenHeaderRow: rabHeaderRow.number,
    tabColor: COLOR.charcoal,
    docNumber: rab.documentNumber,
    sheetTitle: 'RAB Detail',
  });
  void rabLastBanner;

  const groupRefs: { group: RabGroup; cellRef: string; rowNum: number; total: number }[] = [];

  for (const grp of sortedGroups) {
    const gRow = wsRab.addRow([grp.code, grp.name, '', '', '', '', '']);
    wsRab.mergeCells(gRow.number, 2, gRow.number, 7);
    gRow.height = 24;
    for (let c = 1; c <= 7; c += 1) {
      gRow.getCell(c).fill = fillSolid(COLOR.grayBg);
      gRow.getCell(c).border = horizontalBorder(COLOR.borderStrong, COLOR.borderStrong);
    }
    gRow.getCell(1).font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: COLOR.charcoal } };
    gRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };
    gRow.getCell(2).font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: COLOR.charcoal } };
    gRow.getCell(2).alignment = { vertical: 'middle', horizontal: 'left' };

    const grpItems = items
      .filter((i) => i.groupId === grp.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const startRow = wsRab.rowCount + 1;

    grpItems.forEach((item, idx) => {
      const label = item.needsInput ? `${item.name} [Perlu Verifikasi]` : item.name;
      const refNote = [item.ahspCode, item.notes].filter(Boolean).join(' · ');
      const r = wsRab.addRow([
        item.code,
        label,
        Number(item.volume) || 0,
        item.unit,
        Number(item.unitPrice) || 0,
        null,
        refNote,
      ]);
      r.height = estimateRowHeight(label, 48, 21);
      const rowBg = item.needsInput ? COLOR.warnBg : idx % 2 === 1 ? COLOR.zebraBg : COLOR.white;

      r.getCell(6).value = {
        formula: `C${r.number}*E${r.number}`,
        result: Number(item.totalPrice) || 0,
      };
      r.getCell(3).numFmt = QTY_FORMAT;
      r.getCell(5).numFmt = IDR_FORMAT;
      r.getCell(6).numFmt = IDR_FORMAT;

      const aligns: ExcelJS.Alignment['horizontal'][] = ['center', 'left', 'right', 'center', 'right', 'right', 'left'];
      for (let c = 1; c <= 7; c += 1) {
        const cell = r.getCell(c);
        cell.fill = fillSolid(rowBg);
        cell.font = {
          name: FONT_NAME,
          size: 9,
          bold: c === 6,
          color: {
            argb: item.needsInput && c === 2 ? COLOR.warnText : c === 7 ? COLOR.muted : COLOR.charcoal,
          },
        };
        cell.alignment = { vertical: 'middle', horizontal: aligns[c - 1], wrapText: c === 2 || c === 7 };
        cell.border = thinBorderAll(COLOR.border);
      }
    });

    const endRow = wsRab.rowCount;
    const total = grpItems.reduce((s, i) => s + (Number(i.totalPrice) || 0), 0);
    const subRow = wsRab.addRow(['', `Subtotal ${grp.name}`, '', '', '', null, '']);
    wsRab.mergeCells(subRow.number, 2, subRow.number, 5);
    subRow.height = 22;
    subRow.getCell(6).value = {
      formula: endRow >= startRow ? `SUM(F${startRow}:F${endRow})` : '0',
      result: total,
    };
    subRow.getCell(6).numFmt = IDR_FORMAT;
    for (let c = 1; c <= 7; c += 1) {
      const cell = subRow.getCell(c);
      cell.fill = fillSolid(COLOR.white);
      cell.font = { name: FONT_NAME, size: 9, bold: true, color: { argb: COLOR.charcoal } };
      cell.border = horizontalBorder(COLOR.border, COLOR.borderStrong);
    }
    subRow.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
    subRow.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' };

    groupRefs.push({ group: grp, cellRef: `'2. RAB Detail'!F${subRow.number}`, rowNum: subRow.number, total });
  }

  // Grand Direct Cost Row on Sheet 2
  const rabTotalRow = wsRab.addRow(['', 'TOTAL BIAYA LANGSUNG (EX. OVERHEAD, PROFIT & PAJAK)', '', '', '', null, '']);
  wsRab.mergeCells(rabTotalRow.number, 2, rabTotalRow.number, 5);
  rabTotalRow.height = 28;
  rabTotalRow.getCell(6).value = {
    formula: groupRefs.length > 0 ? groupRefs.map((g) => `F${g.rowNum}`).join('+') : '0',
    result: rab.directCost || 0,
  };
  rabTotalRow.getCell(6).numFmt = IDR_FORMAT;
  for (let c = 1; c <= 7; c += 1) {
    const cell = rabTotalRow.getCell(c);
    cell.fill = fillSolid(COLOR.lime);
    cell.font = { name: FONT_NAME, size: 10, bold: true, color: { argb: COLOR.charcoal } };
    cell.border = horizontalBorder(COLOR.charcoal, COLOR.charcoal, 'medium', 'thin');
  }
  rabTotalRow.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
  rabTotalRow.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' };

  wsRab.autoFilter = {
    from: { row: rabHeaderRow.number, column: 1 },
    to: { row: rabHeaderRow.number, column: 7 },
  };

  // ---------------------------------------------------------------------------
  // 3. ANALISA AHSP
  // ---------------------------------------------------------------------------
  const wsAhsp = wb.addWorksheet('3. Analisa AHSP');
  wsAhsp.columns = [
    { width: 13 }, // Kode
    { width: 42 }, // Uraian / Komponen
    { width: 15 }, // Tipe
    { width: 13 }, // Koefisien
    { width: 10 }, // Satuan
    { width: 19 }, // Harga Satuan
    { width: 20 }, // Jumlah
  ];
  addBrandBanner(wsAhsp, 7, {
    companyName,
    title: 'ANALISA HARGA SATUAN PEKERJAAN (AHSP)',
    subtitle: docSubtitle,
    metaRight: rab.documentNumber,
  });
  const ahspHeader = wsAhsp.addRow([
    'Kode',
    'Uraian Pekerjaan / Komponen',
    'Kategori',
    'Koefisien',
    'Satuan',
    'Harga Satuan',
    'Jumlah Harga',
  ]);
  styleTableHeaderRow(ahspHeader, ['center', 'left', 'center', 'right', 'center', 'right', 'right']);
  applySheetChrome(wsAhsp, {
    landscape: true,
    frozenHeaderRow: ahspHeader.number,
    tabColor: COLOR.charcoalSoft,
    docNumber: rab.documentNumber,
    sheetTitle: 'Analisa AHSP',
  });

  let ahspCount = 0;
  for (const item of items) {
    if (!item.components.length) continue;
    ahspCount += 1;
    const hr = wsAhsp.addRow([item.ahspCode || item.code, item.name, 'ITEM AHSP', '', item.unit, '', null]);
    hr.height = 24;
    const startComp = wsAhsp.rowCount + 1;
    const unitSum = item.components.reduce((s, c) => s + c.coefficient * c.unitPrice, 0);

    item.components.forEach((comp, idx) => {
      const r = wsAhsp.addRow([
        comp.code,
        comp.name,
        resourceTypeLabel(comp.resourceType),
        comp.coefficient,
        comp.unit,
        comp.unitPrice,
        null,
      ]);
      r.height = 20;
      r.getCell(4).numFmt = COEF_FORMAT;
      r.getCell(6).numFmt = IDR_FORMAT;
      r.getCell(7).value = {
        formula: `D${r.number}*F${r.number}`,
        result: comp.coefficient * comp.unitPrice,
      };
      r.getCell(7).numFmt = IDR_FORMAT;

      const bg = idx % 2 === 1 ? COLOR.zebraBg : COLOR.white;
      const aligns: ExcelJS.Alignment['horizontal'][] = ['center', 'left', 'center', 'right', 'center', 'right', 'right'];
      for (let c = 1; c <= 7; c += 1) {
        const cell = r.getCell(c);
        cell.fill = fillSolid(bg);
        cell.font = { name: FONT_NAME, size: 9, color: { argb: c === 3 ? COLOR.muted : COLOR.charcoal } };
        cell.alignment = { vertical: 'middle', horizontal: aligns[c - 1], wrapText: c === 2 };
        cell.border = thinBorderAll(COLOR.border);
      }
    });

    const endComp = wsAhsp.rowCount;
    hr.getCell(7).value = {
      formula: endComp >= startComp ? `SUM(G${startComp}:G${endComp})` : '0',
      result: unitSum,
    };
    hr.getCell(7).numFmt = IDR_FORMAT;
    const hAligns: ExcelJS.Alignment['horizontal'][] = ['center', 'left', 'center', 'right', 'center', 'right', 'right'];
    for (let c = 1; c <= 7; c += 1) {
      const cell = hr.getCell(c);
      cell.fill = fillSolid(COLOR.grayBg);
      cell.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: c === 3 ? COLOR.muted : COLOR.charcoal } };
      cell.alignment = { vertical: 'middle', horizontal: hAligns[c - 1] };
      cell.border = horizontalBorder(COLOR.borderStrong, COLOR.borderStrong);
    }
  }
  if (ahspCount === 0) {
    const empty = wsAhsp.addRow(['', 'Tidak ada komponen analisa AHSP pada dokumen RAB ini (mode manual).', '', '', '', '', '']);
    wsAhsp.mergeCells(empty.number, 2, empty.number, 7);
    empty.height = 28;
    empty.getCell(2).font = { name: FONT_NAME, size: 9.5, italic: true, color: { argb: COLOR.muted } };
    empty.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' };
  }

  // ---------------------------------------------------------------------------
  // 4, 5, 6. KEBUTUHAN MATERIAL / TENAGA KERJA / PERALATAN
  // ---------------------------------------------------------------------------
  const buildReq = (sheetName: string, title: string, rType: 'material' | 'labor' | 'equipment', tabColor: string) => {
    const ws = wb.addWorksheet(sheetName);
    ws.columns = [
      { width: 13 }, // Kode
      { width: 44 }, // Nama
      { width: 11 }, // Satuan
      { width: 16 }, // Kebutuhan
      { width: 19 }, // Harga Satuan
      { width: 22 }, // Total Biaya
    ];
    addBrandBanner(ws, 6, {
      companyName,
      title,
      subtitle: docSubtitle,
      metaRight: rab.documentNumber,
    });
    const hdr = ws.addRow(['Kode', 'Uraian Sumber Daya', 'Satuan', 'Total Kebutuhan', 'Harga Satuan', 'Total Biaya']);
    styleTableHeaderRow(hdr, ['center', 'left', 'center', 'right', 'right', 'right']);
    applySheetChrome(ws, {
      landscape: false,
      frozenHeaderRow: hdr.number,
      tabColor,
      docNumber: rab.documentNumber,
      sheetTitle: title,
    });

    const agg = new Map<string, { code: string; name: string; unit: string; qty: number; price: number }>();
    items.forEach((it) =>
      it.components.forEach((c) => {
        if (c.resourceType !== rType) return;
        const k = `${c.code}|${c.unit}`;
        const p = agg.get(k) || { code: c.code, name: c.name, unit: c.unit, qty: 0, price: c.unitPrice };
        p.qty += c.coefficient * it.volume;
        agg.set(k, p);
      })
    );
    const vals = Array.from(agg.values()).sort((a, b) => a.code.localeCompare(b.code));
    const startData = ws.rowCount + 1;

    vals.forEach((e, idx) => {
      const r = ws.addRow([e.code, e.name, e.unit, e.qty, e.price, null]);
      r.height = 21;
      r.getCell(4).numFmt = QTY_FORMAT;
      r.getCell(5).numFmt = IDR_FORMAT;
      r.getCell(6).value = { formula: `D${r.number}*E${r.number}`, result: e.qty * e.price };
      r.getCell(6).numFmt = IDR_FORMAT;

      const bg = idx % 2 === 1 ? COLOR.zebraBg : COLOR.white;
      const aligns: ExcelJS.Alignment['horizontal'][] = ['center', 'left', 'center', 'right', 'right', 'right'];
      for (let c = 1; c <= 6; c += 1) {
        const cell = r.getCell(c);
        cell.fill = fillSolid(bg);
        cell.font = { name: FONT_NAME, size: 9, bold: c === 6, color: { argb: COLOR.charcoal } };
        cell.alignment = { vertical: 'middle', horizontal: aligns[c - 1], wrapText: c === 2 };
        cell.border = thinBorderAll(COLOR.border);
      }
    });

    if (vals.length === 0) {
      const empty = ws.addRow(['', `Tidak ada kebutuhan ${resourceTypeLabel(rType).toLowerCase()} pada dokumen ini.`, '', '', '', '']);
      ws.mergeCells(empty.number, 2, empty.number, 6);
      empty.height = 28;
      empty.getCell(2).font = { name: FONT_NAME, size: 9.5, italic: true, color: { argb: COLOR.muted } };
      empty.getCell(2).alignment = { vertical: 'middle', horizontal: 'center' };
    }

    const endData = ws.rowCount;
    const totalVal = vals.reduce((s, e) => s + e.qty * e.price, 0);
    const tr = ws.addRow(['', `TOTAL ${title}`, '', '', '', null]);
    ws.mergeCells(tr.number, 2, tr.number, 5);
    tr.height = 26;
    tr.getCell(6).value = {
      formula: vals.length > 0 && endData >= startData ? `SUM(F${startData}:F${endData})` : '0',
      result: totalVal,
    };
    tr.getCell(6).numFmt = IDR_FORMAT;
    for (let c = 1; c <= 6; c += 1) {
      const cell = tr.getCell(c);
      cell.fill = fillSolid(COLOR.limeSoft);
      cell.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: COLOR.charcoal } };
      cell.border = horizontalBorder(COLOR.charcoal, COLOR.charcoal, 'medium', 'thin');
    }
    tr.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
    tr.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' };

    ws.autoFilter = {
      from: { row: hdr.number, column: 1 },
      to: { row: hdr.number, column: 6 },
    };
  };

  buildReq('4. Kebutuhan Material', 'REKAP KEBUTUHAN MATERIAL', 'material', 'FF4B5563');
  buildReq('5. Kebutuhan Tenaga Kerja', 'REKAP KEBUTUHAN TENAGA KERJA', 'labor', 'FF6B7280');
  buildReq('6. Kebutuhan Peralatan', 'REKAP KEBUTUHAN PERALATAN', 'equipment', 'FF9CA3AF');

  // ---------------------------------------------------------------------------
  // 7. REKAPITULASI (Print-Ready Executive Summary)
  // ---------------------------------------------------------------------------
  const wsRekap = wb.addWorksheet('7. Rekapitulasi');
  wsRekap.columns = [
    { width: 10 }, // Kode
    { width: 46 }, // Kelompok Pekerjaan
    { width: 24 }, // Jumlah Harga
    { width: 13 }, // Bobot (%)
  ];
  addBrandBanner(wsRekap, 4, {
    companyName,
    title: 'REKAPITULASI ANGGARAN BIAYA',
    subtitle: docSubtitle,
    metaRight: rab.documentNumber,
  });
  const rekHdr = wsRekap.addRow(['Kode', 'Kelompok Pekerjaan', 'Jumlah Harga', 'Bobot (%)']);
  styleTableHeaderRow(rekHdr, ['center', 'left', 'right', 'right']);
  applySheetChrome(wsRekap, {
    landscape: false,
    frozenHeaderRow: rekHdr.number,
    tabColor: COLOR.lime,
    docNumber: rab.documentNumber,
    sheetTitle: 'Rekapitulasi',
  });

  const rekStartRow = wsRekap.rowCount + 1;
  const directRowNumPlaceholder = rekStartRow + groupRefs.length;

  groupRefs.forEach(({ group, cellRef, total }, idx) => {
    const r = wsRekap.addRow([group.code, group.name, null, null]);
    r.height = 22;
    r.getCell(3).value = { formula: cellRef, result: total };
    r.getCell(3).numFmt = IDR_FORMAT;
    r.getCell(4).value = {
      formula: `IF($C$${directRowNumPlaceholder}>0,C${r.number}/$C$${directRowNumPlaceholder},0)`,
      result: rab.directCost > 0 ? total / rab.directCost : 0,
    };
    r.getCell(4).numFmt = PCT_FORMAT;

    const bg = idx % 2 === 1 ? COLOR.zebraBg : COLOR.white;
    const aligns: ExcelJS.Alignment['horizontal'][] = ['center', 'left', 'right', 'right'];
    for (let c = 1; c <= 4; c += 1) {
      const cell = r.getCell(c);
      cell.fill = fillSolid(bg);
      cell.font = { name: FONT_NAME, size: 9.5, bold: c === 3, color: { argb: c === 4 ? COLOR.muted : COLOR.charcoal } };
      cell.alignment = { vertical: 'middle', horizontal: aligns[c - 1], wrapText: c === 2 };
      cell.border = thinBorderAll(COLOR.border);
    }
  });

  const rekEndRow = wsRekap.rowCount;
  const dcRow = wsRekap.addRow(['', 'JUMLAH BIAYA LANGSUNG', null, null]);
  dcRow.height = 25;
  dcRow.getCell(3).value = {
    formula: groupRefs.length > 0 && rekEndRow >= rekStartRow ? `SUM(C${rekStartRow}:C${rekEndRow})` : '0',
    result: rab.directCost || 0,
  };
  dcRow.getCell(3).numFmt = IDR_FORMAT;
  dcRow.getCell(4).value = {
    formula: `IF(C${dcRow.number}>0,1,0)`,
    result: rab.directCost > 0 ? 1 : 0,
  };
  dcRow.getCell(4).numFmt = PCT_FORMAT;
  for (let c = 1; c <= 4; c += 1) {
    const cell = dcRow.getCell(c);
    cell.fill = fillSolid(COLOR.grayBg);
    cell.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: COLOR.charcoal } };
    cell.border = horizontalBorder(COLOR.charcoal, COLOR.borderStrong);
  }
  dcRow.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
  dcRow.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };
  dcRow.getCell(4).alignment = { vertical: 'middle', horizontal: 'right' };

  // Optional cost adjustments (only render non-zero lines to keep summary crisp & uncluttered)
  const adjustmentRows: [string, number][] = [];
  if ((rab.overheadAmount || 0) > 0) adjustmentRows.push(['Overhead', rab.overheadAmount]);
  if ((rab.profitAmount || 0) > 0) adjustmentRows.push(['Keuntungan (Profit)', rab.profitAmount]);
  if ((rab.contingencyAmount || 0) > 0) adjustmentRows.push(['Biaya Tak Terduga (Contingency)', rab.contingencyAmount]);
  if ((rab.transportationCost || 0) > 0) adjustmentRows.push(['Transportasi', rab.transportationCost]);
  if ((rab.administrationCost || 0) > 0) adjustmentRows.push(['Administrasi', rab.administrationCost]);
  if ((rab.additionalCost || 0) > 0) adjustmentRows.push(['Biaya Tambahan', rab.additionalCost]);
  if ((rab.discount || 0) > 0) adjustmentRows.push(['Diskon', -rab.discount]);

  const adjStart = wsRekap.rowCount + 1;
  adjustmentRows.forEach(([lbl, val]) => {
    const r = wsRekap.addRow(['', lbl, val, '']);
    r.height = 21;
    r.getCell(3).numFmt = IDR_FORMAT;
    for (let c = 1; c <= 4; c += 1) {
      const cell = r.getCell(c);
      cell.fill = fillSolid(COLOR.white);
      cell.font = { name: FONT_NAME, size: 9.5, color: { argb: COLOR.charcoal } };
      cell.border = horizontalBorder(COLOR.border, COLOR.border);
    }
    r.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
    r.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };
  });
  const adjEnd = wsRekap.rowCount;

  // Subtotal Sebelum Pajak
  const subTaxRow = wsRekap.addRow(['', 'Subtotal Sebelum Pajak', null, '']);
  subTaxRow.height = 23;
  subTaxRow.getCell(3).value = {
    formula:
      adjEnd >= adjStart ? `C${dcRow.number}+SUM(C${adjStart}:C${adjEnd})` : `C${dcRow.number}`,
    result: rab.subtotalBeforeTax || 0,
  };
  subTaxRow.getCell(3).numFmt = IDR_FORMAT;
  for (let c = 1; c <= 4; c += 1) {
    const cell = subTaxRow.getCell(c);
    cell.fill = fillSolid(COLOR.grayBg);
    cell.font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: COLOR.charcoal } };
    cell.border = horizontalBorder(COLOR.borderStrong, COLOR.borderStrong);
  }
  subTaxRow.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
  subTaxRow.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };

  // Tax row (only shown when > 0)
  let taxRowNum: number | null = null;
  if ((rab.taxAmount || 0) > 0) {
    const tr = wsRekap.addRow(['', 'Pajak (PPN)', rab.taxAmount, '']);
    taxRowNum = tr.number;
    tr.height = 21;
    tr.getCell(3).numFmt = IDR_FORMAT;
    for (let c = 1; c <= 4; c += 1) {
      const cell = tr.getCell(c);
      cell.fill = fillSolid(COLOR.white);
      cell.font = { name: FONT_NAME, size: 9.5, color: { argb: COLOR.charcoal } };
      cell.border = horizontalBorder(COLOR.border, COLOR.border);
    }
    tr.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
    tr.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };
  }

  // Grand Total
  const grandRow = wsRekap.addRow(['', 'TOTAL AKHIR', null, '']);
  grandRow.height = 25;
  grandRow.getCell(3).value = {
    formula: taxRowNum ? `C${subTaxRow.number}+C${taxRowNum}` : `C${subTaxRow.number}`,
    result: rab.grandTotal || 0,
  };
  grandRow.getCell(3).numFmt = IDR_FORMAT;
  for (let c = 1; c <= 4; c += 1) {
    const cell = grandRow.getCell(c);
    cell.fill = fillSolid(COLOR.white);
    cell.font = { name: FONT_NAME, size: 10, bold: true, color: { argb: COLOR.charcoal } };
    cell.border = horizontalBorder(COLOR.charcoal, COLOR.borderStrong);
  }
  grandRow.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
  grandRow.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };

  // Rounded Total Highlight Banner
  const roundingStep = rab.roundingStep && rab.roundingStep > 1 ? rab.roundingStep : 1;
  const roundRow = wsRekap.addRow(['', 'TOTAL DIBULATKAN', null, '']);
  roundRow.height = 30;
  roundRow.getCell(3).value = {
    formula: roundingStep > 1 ? `ROUND(C${grandRow.number}/${roundingStep},0)*${roundingStep}` : `ROUND(C${grandRow.number},0)`,
    result: rab.roundedTotal || 0,
  };
  roundRow.getCell(3).numFmt = IDR_FORMAT;
  for (let c = 1; c <= 4; c += 1) {
    const cell = roundRow.getCell(c);
    cell.fill = fillSolid(COLOR.lime);
    cell.font = { name: FONT_NAME, size: 11, bold: true, color: { argb: COLOR.charcoal } };
    cell.border = horizontalBorder(COLOR.charcoal, COLOR.charcoal, 'medium', 'thin');
  }
  roundRow.getCell(2).alignment = { vertical: 'middle', horizontal: 'right' };
  roundRow.getCell(3).alignment = { vertical: 'middle', horizontal: 'right' };

  // Terbilang Box on Recap
  const rGap = wsRekap.addRow([]);
  rGap.height = 10;
  const rTb = wsRekap.addRow(['TERBILANG', terbilangRupiah(rab.roundedTotal || 0), '', '']);
  wsRekap.mergeCells(rTb.number, 2, rTb.number, 4);
  rTb.height = estimateRowHeight(terbilangRupiah(rab.roundedTotal || 0), 60, 26);
  rTb.getCell(1).font = { name: FONT_NAME, size: 8.5, bold: true, color: { argb: COLOR.charcoal } };
  rTb.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };
  rTb.getCell(2).font = { name: FONT_NAME, size: 9.5, italic: true, bold: true, color: { argb: COLOR.charcoal } };
  rTb.getCell(2).alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 };
  for (let c = 1; c <= 4; c += 1) {
    rTb.getCell(c).fill = fillSolid(COLOR.limeSoft);
    rTb.getCell(c).border = thinBorderAll(COLOR.borderStrong);
  }

  // Signature Block
  const sGap = wsRekap.addRow([]);
  sGap.height = 20;
  const sigRole = wsRekap.addRow(['', 'Disusun Oleh,', '', 'Disetujui Oleh,']);
  sigRole.height = 18;
  sigRole.getCell(2).font = { name: FONT_NAME, size: 9, color: { argb: COLOR.muted } };
  sigRole.getCell(4).font = { name: FONT_NAME, size: 9, color: { argb: COLOR.muted } };
  sigRole.getCell(2).alignment = { horizontal: 'center' };
  sigRole.getCell(4).alignment = { horizontal: 'center' };

  const sigSpace = wsRekap.addRow([]);
  sigSpace.height = 42;

  const sigName = wsRekap.addRow([
    '',
    rab.preparedBy || '(____________________)',
    '',
    rab.projectOwner || '(____________________)',
  ]);
  sigName.height = 20;
  [2, 4].forEach((c) => {
    sigName.getCell(c).font = { name: FONT_NAME, size: 9.5, bold: true, color: { argb: COLOR.charcoal } };
    sigName.getCell(c).alignment = { horizontal: 'center', vertical: 'middle' };
    sigName.getCell(c).border = { top: { style: 'thin', color: { argb: COLOR.borderStrong } } };
  });

  // Generate & download blob
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = buildSafeFilename(rab);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
