import { jsPDF } from 'jspdf';
import autoTableImport, { type UserOptions } from 'jspdf-autotable';
import { formatDateID, formatIDR, formatNumber } from '../calculations/format';
import { terbilangRupiah } from '../calculations/terbilang';
import type { RabDocument, RabGroup, RabItem } from '../types';

export interface PdfExportOptions {
  companyName?: string;
  companyAddress?: string;
  signatureLeftLabel?: string;
  signatureRightLabel?: string;
  footerNote?: string;
}

type AutoTableFn = (doc: jsPDF, options: UserOptions) => void;

function resolveAutoTable(): AutoTableFn {
  // Under Vite/ESM CJS interop, jspdf-autotable's default export can be either
  // the callable function or a namespace object wrapping `.default`.
  if (typeof autoTableImport === 'function') {
    return autoTableImport as AutoTableFn;
  }
  const nested = (autoTableImport as unknown as { default?: unknown })?.default;
  if (typeof nested === 'function') {
    return nested as AutoTableFn;
  }
  throw new Error('Modul tabel PDF (jspdf-autotable) gagal dimuat.');
}

function resolveJsPdfConstructor(): typeof jsPDF {
  if (typeof jsPDF === 'function') {
    return jsPDF;
  }
  throw new Error('Modul pembuat PDF (jsPDF) gagal dimuat.');
}

function buildSafeFilename(rab: RabDocument): string {
  const safeTitle = (rab.title || 'RAB').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48) || 'RAB';
  const safeDocNo = (rab.documentNumber || 'DOC').replace(/[^a-zA-Z0-9_-]/g, '-');
  return `${safeTitle}_${safeDocNo}.pdf`;
}

export function buildRabPdfDocument(
  rab: RabDocument,
  groups: RabGroup[],
  items: RabItem[],
  options: PdfExportOptions = {}
): jsPDF {
  const JsPDFCtor = resolveJsPdfConstructor();
  const runAutoTable = resolveAutoTable();
  const doc = new JsPDFCtor({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentW = pageW - marginX * 2;

  doc.setFillColor(32, 33, 36);
  doc.rect(marginX, 12, contentW, 1.5, 'F');
  doc.setFillColor(185, 243, 74);
  doc.rect(marginX, 12, 36, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(32, 33, 36);
  doc.text(options.companyName || 'RAB GENERATOR', marginX, 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(95, 99, 104);
  doc.text('RENCANA ANGGARAN BIAYA (RAB)', marginX, 25);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(32, 33, 36);
  doc.text(`No. Dokumen: ${rab.documentNumber || '-'}`, pageW - marginX, 20, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(95, 99, 104);
  doc.text(`Tanggal: ${formatDateID(rab.date)}`, pageW - marginX, 25, { align: 'right' });
  doc.text(`Metode: ${(rab.calculationMethod || 'automatic').toUpperCase()}`, pageW - marginX, 29.5, { align: 'right' });

  doc.setDrawColor(229, 231, 235);
  doc.setFillColor(244, 245, 246);
  doc.roundedRect(marginX, 34, contentW, 22, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(32, 33, 36);
  const titleLines = doc.splitTextToSize(rab.title || 'Dokumen RAB', contentW - 8);
  doc.text(titleLines[0] || 'Dokumen RAB', marginX + 4, 41);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(70, 74, 79);
  doc.text(`Pemilik Proyek : ${rab.projectOwner || '-'}`, marginX + 4, 47);
  doc.text(`Lokasi Proyek  : ${rab.location || '-'}`, marginX + 4, 52);
  doc.text(`Disusun Oleh   : ${rab.preparedBy || '-'}`, pageW / 2 + 4, 47);
  doc.text(`Versi Dokumen  : v${rab.version || 1}`, pageW / 2 + 4, 52);

  const sortedGroups = [...groups].sort((a, b) => a.sortOrder - b.sortOrder);
  const bodyRows: (string | { content: string; colSpan?: number; styles?: Record<string, unknown> })[][] = [];
  for (const grp of sortedGroups) {
    const grpItems = items
      .filter((i) => i.groupId === grp.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const grpSubtotal = grpItems.reduce((s, i) => s + (Number(i.totalPrice) || 0), 0);
    bodyRows.push([{ content: grp.name, colSpan: 6, styles: { fillColor: [244, 245, 246], fontStyle: 'bold' } }]);
    for (const item of grpItems) {
      bodyRows.push([
        item.code || '-',
        (item.name || '-') + (item.needsInput ? ' [Perlu Verifikasi]' : ''),
        formatNumber(Number(item.volume) || 0, 2),
        item.unit || '-',
        formatIDR(Number(item.unitPrice) || 0),
        formatIDR(Number(item.totalPrice) || 0),
      ]);
    }
    bodyRows.push([
      { content: `Subtotal ${grp.code}`, colSpan: 5, styles: { halign: 'right', fontStyle: 'bold' } },
      { content: formatIDR(grpSubtotal), styles: { halign: 'right', fontStyle: 'bold' } },
    ]);
  }

  if (bodyRows.length === 0) {
    bodyRows.push([
      { content: 'Belum ada item pekerjaan.', colSpan: 6, styles: { halign: 'center', fontStyle: 'italic' } },
    ]);
  }

  runAutoTable(doc, {
    startY: 60,
    margin: { left: marginX, right: marginX, bottom: 18 },
    head: [['Kode', 'Uraian Pekerjaan', 'Volume', 'Sat.', 'Harga Satuan', 'Jumlah Harga']],
    body: bodyRows as UserOptions['body'],
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2, lineColor: [229, 231, 235], lineWidth: 0.2, textColor: [32, 33, 36] },
    headStyles: { fillColor: [32, 33, 36], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.8 },
    columnStyles: {
      0: { cellWidth: 16 },
      2: { cellWidth: 17, halign: 'right' },
      3: { cellWidth: 13, halign: 'center' },
      4: { cellWidth: 28, halign: 'right' },
      5: { cellWidth: 30, halign: 'right' },
    },
  });

  let summaryY = ((doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 80) + 6;
  if (summaryY > pageH - 72) {
    doc.addPage();
    summaryY = 18;
  }

  const summaryRows: [string, string][] = [['Jumlah Biaya Langsung', formatIDR(rab.directCost || 0)]];
  if ((rab.overheadAmount || 0) > 0) summaryRows.push(['Overhead', formatIDR(rab.overheadAmount)]);
  if ((rab.profitAmount || 0) > 0) summaryRows.push(['Keuntungan', formatIDR(rab.profitAmount)]);
  if ((rab.contingencyAmount || 0) > 0) summaryRows.push(['Contingency', formatIDR(rab.contingencyAmount)]);
  if ((rab.transportationCost || 0) > 0) summaryRows.push(['Transportasi', formatIDR(rab.transportationCost)]);
  if ((rab.administrationCost || 0) > 0) summaryRows.push(['Administrasi', formatIDR(rab.administrationCost)]);
  if ((rab.additionalCost || 0) > 0) summaryRows.push(['Biaya Tambahan', formatIDR(rab.additionalCost)]);
  if ((rab.discount || 0) > 0) summaryRows.push(['Diskon', `- ${formatIDR(rab.discount)}`]);
  summaryRows.push(['Subtotal Sebelum Pajak', formatIDR(rab.subtotalBeforeTax || 0)]);
  if ((rab.taxAmount || 0) > 0) summaryRows.push(['Pajak (PPN)', formatIDR(rab.taxAmount)]);
  summaryRows.push(['Total Akhir', formatIDR(rab.grandTotal || 0)]);
  summaryRows.push(['Total Dibulatkan', formatIDR(rab.roundedTotal || 0)]);

  runAutoTable(doc, {
    startY: summaryY,
    margin: { left: pageW / 2 - 12, right: marginX },
    body: summaryRows,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2.2, lineColor: [229, 231, 235], textColor: [32, 33, 36] },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold', cellWidth: 38 } },
    didParseCell(data) {
      if (data.row.index === summaryRows.length - 1) {
        data.cell.styles.fillColor = [185, 243, 74];
        data.cell.styles.fontStyle = 'bold';
      }
    },
  });

  let y = ((doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || summaryY + 35) + 6;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  const terbilangLines = doc.splitTextToSize(terbilangRupiah(rab.roundedTotal || 0), contentW - 26);
  const boxHeight = Math.max(11, terbilangLines.length * 4.2 + 5);

  if (y + boxHeight + 36 > pageH - 12) {
    doc.addPage();
    y = 18;
  }

  doc.setFillColor(244, 245, 246);
  doc.setDrawColor(229, 231, 235);
  doc.roundedRect(marginX, y, contentW, boxHeight, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(32, 33, 36);
  doc.text('Terbilang:', marginX + 3, y + 5.5);
  doc.setFont('helvetica', 'italic');
  doc.text(terbilangLines, marginX + 20, y + 5.5);

  const sigY = y + boxHeight + 12;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(options.signatureLeftLabel || 'Disusun Oleh', marginX + 24, sigY, { align: 'center' });
  doc.text(options.signatureRightLabel || 'Disetujui Oleh', pageW - marginX - 24, sigY, { align: 'center' });
  doc.text(rab.preparedBy || '(____________________)', marginX + 24, sigY + 18, { align: 'center' });
  doc.text(rab.projectOwner || '(____________________)', pageW - marginX - 24, sigY + 18, { align: 'center' });

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 124, 130);
    doc.text(`RAB GENERATOR · ${rab.documentNumber || '-'} · Halaman ${p} dari ${totalPages}`, pageW / 2, pageH - 7, { align: 'center' });
  }
  return doc;
}

export function downloadRabPdf(rab: RabDocument, groups: RabGroup[], items: RabItem[], options?: PdfExportOptions): void {
  const doc = buildRabPdfDocument(rab, groups, items, options);
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = buildSafeFilename(rab);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function getRabPdfBlobUrl(rab: RabDocument, groups: RabGroup[], items: RabItem[], options?: PdfExportOptions): string {
  return URL.createObjectURL(buildRabPdfDocument(rab, groups, items, options).output('blob'));
}
