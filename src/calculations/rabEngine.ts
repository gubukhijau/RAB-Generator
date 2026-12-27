import { generateDocumentNumber, generateId } from './format';
import type {
  AhspComponent,
  CostSettingItem,
  MasterAhsp,
  ProjectTemplate,
  RabCostSettings,
  RabDocument,
  RabGroup,
  RabInputSpec,
  RabItem,
  RabProject,
} from '../types';

export function computeAhspUnitPrice(components: AhspComponent[]): number {
  return components.reduce((sum, c) => sum + c.coefficient * c.unitPrice, 0);
}

export function roundCurrency(value: number, step = 100): number {
  if (!Number.isFinite(value)) return 0;
  if (!step || step <= 1) return Math.round(value);
  return Math.round(value / step) * step;
}

export function calculateCostComponent(
  setting: CostSettingItem,
  bases: { directCost: number; subtotalWithOverhead: number; subtotalWithProfit: number; subtotalBeforeTax: number }
): number {
  if (!setting || !Number.isFinite(setting.value) || setting.value <= 0) return 0;
  if (setting.mode === 'fixed') return setting.value;
  return ((bases[setting.base || 'directCost'] ?? bases.directCost) * setting.value) / 100;
}

export function recalculateRabSummary(items: RabItem[], costSettings: RabCostSettings, roundingStep = 100) {
  const directCost = items.reduce((sum, item) => sum + (Number.isFinite(item.totalPrice) ? item.totalPrice : 0), 0);
  const overheadAmount = calculateCostComponent(costSettings.overhead, {
    directCost,
    subtotalWithOverhead: directCost,
    subtotalWithProfit: directCost,
    subtotalBeforeTax: directCost,
  });
  const subtotalWithOverhead = directCost + overheadAmount;
  const profitAmount = calculateCostComponent(costSettings.profit, {
    directCost,
    subtotalWithOverhead,
    subtotalWithProfit: subtotalWithOverhead,
    subtotalBeforeTax: subtotalWithOverhead,
  });
  const subtotalWithProfit = subtotalWithOverhead + profitAmount;
  const contingencyAmount = calculateCostComponent(costSettings.contingency, {
    directCost,
    subtotalWithOverhead,
    subtotalWithProfit,
    subtotalBeforeTax: subtotalWithProfit,
  });
  const transportationCost = Number(costSettings.transportationCost) || 0;
  const administrationCost = Number(costSettings.administrationCost) || 0;
  const additionalCost = Number(costSettings.additionalCost) || 0;
  const discount = Number(costSettings.discount) || 0;
  const subtotalBeforeTax = Math.max(
    0,
    subtotalWithProfit + contingencyAmount + transportationCost + administrationCost + additionalCost - discount
  );
  const taxAmount = calculateCostComponent(costSettings.tax, {
    directCost,
    subtotalWithOverhead,
    subtotalWithProfit,
    subtotalBeforeTax,
  });
  const grandTotal = subtotalBeforeTax + taxAmount;
  const roundedTotal = roundCurrency(grandTotal, roundingStep);
  const warningsCount = items.filter((i) => i.needsInput || Boolean(i.warningMessage)).length;

  return {
    directCost,
    overheadAmount,
    profitAmount,
    contingencyAmount,
    transportationCost,
    administrationCost,
    additionalCost,
    discount,
    subtotalBeforeTax,
    taxAmount,
    grandTotal,
    roundedTotal,
    warningsCount,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function evaluateTemplateFormula(
  formulaKey: string,
  spec: RabInputSpec
): { volume: number; formulaLabel: string; needsInput: boolean; warningMessage?: string } {
  const width = Math.max(0, Number(spec.buildingWidth) || 0);
  const length = Math.max(0, Number(spec.buildingLength) || 0);
  const floors = Math.max(1, Math.round(Number(spec.floors) || 1));
  const floorHeight = Math.max(0, Number(spec.floorHeight) || 0);
  const footprintArea = spec.footprintArea > 0 ? spec.footprintArea : width * length;
  const totalBuildingArea =
    spec.totalBuildingArea > 0
      ? spec.totalBuildingArea
      : spec.floorAreas.length > 0
      ? spec.floorAreas.reduce((s, f) => s + (Number(f.area) || 0), 0)
      : footprintArea * floors;
  const perimeter = width > 0 && length > 0 ? 2 * (width + length) : 4 * Math.sqrt(Math.max(footprintArea, 0));
  const roomCountTotal =
    (spec.bedrooms || 0) + (spec.bathrooms || 0) + (spec.livingRooms || 0) + (spec.familyRooms || 0) +
    (spec.kitchens || 0) + (spec.diningRooms || 0) + (spec.garages || 0) + (spec.storageRooms || 0) +
    (spec.customRooms?.length || 0);
  const wallOpenings = Math.max(0, Number(spec.wallOpeningAreaM2) || 0);
  const roofSlopeDeg = Number(spec.roofSlopeDeg) > 0 ? Number(spec.roofSlopeDeg) : 0;

  switch (formulaKey) {
    case 'perimeterFootprint':
      return { volume: round2(perimeter + 4), formulaLabel: `2 × (${width} + ${length}) + 4 m bouwplank`, needsInput: perimeter <= 0, warningMessage: perimeter <= 0 ? 'Lebar dan panjang bangunan belum diisi.' : undefined };
    case 'foundationExcavationVolume': {
      const fLen = Number(spec.foundationLengthM) || 0;
      const fWid = Number(spec.foundationWidthM) || 0;
      const fDep = Number(spec.foundationDepthM) || 0;
      if (fLen <= 0 || fWid <= 0 || fDep <= 0) {
        return { volume: 0, formulaLabel: 'Panjang × Lebar × Kedalaman galian pondasi', needsInput: true, warningMessage: 'Isi dimensi pondasi berdasarkan gambar teknis.' };
      }
      return { volume: round2(fLen * fWid * fDep), formulaLabel: `${fLen} × ${fWid} × ${fDep} m`, needsInput: false };
    }
    case 'foundationConcreteVolume': {
      const fLen = Number(spec.foundationLengthM) || 0;
      const fWid = Number(spec.foundationWidthM) || 0;
      const fDep = Number(spec.foundationDepthM) || 0;
      if (fLen <= 0 || fWid <= 0 || fDep <= 0) {
        return { volume: 0, formulaLabel: 'Panjang × Luas penampang pondasi', needsInput: true, warningMessage: 'Dimensi penampang pondasi wajib diisi dari spesifikasi rekayasa.' };
      }
      return { volume: round2(fLen * fWid * fDep * 0.75), formulaLabel: `${fLen} × ${fWid} × ${fDep} × 0.75`, needsInput: false };
    }
    case 'sandUnderFloorVolume':
      return { volume: round2(footprintArea * 0.05), formulaLabel: `${round2(footprintArea)} m² × 0.05 m`, needsInput: footprintArea <= 0 };
    case 'manualRequiredConcrete':
      return { volume: 0, formulaLabel: '∑ (P × L × T) sloof, kolom, balok & pelat', needsInput: true, warningMessage: 'Wajib input volume beton aktual dari gambar struktur.' };
    case 'manualRequiredRebar':
      return { volume: 0, formulaLabel: '∑ Berat tulangan dari BBS / gambar struktur (kg)', needsInput: true, warningMessage: 'Wajib input kebutuhan besi tulangan aktual (kg).' };
    case 'wallAreaNet': {
      const interiorLength = Math.max(0, roomCountTotal - 1) * Math.max(width * 0.45, 0);
      const totalWallLength = (perimeter + interiorLength) * floors;
      const netWall = Math.max(0, totalWallLength * floorHeight - wallOpenings);
      return {
        volume: round2(netWall),
        formulaLabel: `(${round2(totalWallLength)} m × ${floorHeight} m) - ${round2(wallOpenings)} m² bukaan`,
        needsInput: totalWallLength <= 0 || floorHeight <= 0,
        warningMessage: wallOpenings <= 0 ? 'Periksa pengurangan luas bukaan pintu/jendela (saat ini 0 m²).' : undefined,
      };
    }
    case 'wallPlasterAreaTwoSides': {
      const w = evaluateTemplateFormula('wallAreaNet', spec);
      return { volume: round2(w.volume * 2), formulaLabel: `2 sisi × ${w.volume} m²`, needsInput: w.needsInput, warningMessage: w.warningMessage };
    }
    case 'roofAreaSloped': {
      if (spec.roofShape === 'Datar (Flat)' || spec.roofShape === 'Flat') {
        return { volume: round2(footprintArea), formulaLabel: `Atap datar = ${round2(footprintArea)} m²`, needsInput: footprintArea <= 0 };
      }
      if (roofSlopeDeg <= 0) {
        return { volume: 0, formulaLabel: 'Luas proyeksi / cos(sudut)', needsInput: true, warningMessage: 'Masukkan sudut kemiringan atap (derajat).' };
      }
      const overhang = width > 0 && length > 0 ? (width + 1.2) * (length + 1.2) : footprintArea * 1.15;
      return { volume: round2(overhang / Math.max(Math.cos((roofSlopeDeg * Math.PI) / 180), 0.25)), formulaLabel: `${round2(overhang)} m² / cos(${roofSlopeDeg}°)`, needsInput: false };
    }
    case 'totalBuildingArea':
      return { volume: round2(totalBuildingArea), formulaLabel: `Total luas lantai = ${round2(totalBuildingArea)} m²`, needsInput: totalBuildingArea <= 0 };
    case 'estimatedDoorsCount':
      return { volume: Math.max(1, (spec.bedrooms || 0) + (spec.bathrooms || 0) + 2 + (spec.storageRooms || 0)), formulaLabel: 'Berdasarkan jumlah kamar & pintu utama', needsInput: false };
    case 'estimatedWindowsCount':
      return { volume: Math.max(2, (spec.bedrooms || 0) + (spec.livingRooms || 0) * 2 + (spec.familyRooms || 0) + 1), formulaLabel: 'Berdasarkan komposisi ruangan', needsInput: false };
    case 'bathroomsCount':
      return { volume: Math.max(0, spec.bathrooms || 0), formulaLabel: `${spec.bathrooms || 0} kamar mandi`, needsInput: (spec.bathrooms || 0) <= 0 };
    case 'plumbingLengthEstimate':
      return { volume: round2(Math.max(1, spec.bathrooms || 1) * 12 + (spec.kitchens || 0) * 6), formulaLabel: 'Estimasi jaringan pipa PVC', needsInput: false };
    case 'electricalPointsEstimate':
      return { volume: Math.max(4, Math.ceil(totalBuildingArea / 10) + roomCountTotal * 2), formulaLabel: `ceil(${round2(totalBuildingArea)}/10) + ${roomCountTotal}×2`, needsInput: totalBuildingArea <= 0 };
    default: {
      const n = Number(formulaKey);
      if (Number.isFinite(n) && n >= 0) return { volume: round2(n), formulaLabel: String(n), needsInput: false };
      return { volume: 0, formulaLabel: formulaKey || 'Input manual', needsInput: true, warningMessage: 'Formula memerlukan input volume manual.' };
    }
  }
}

export function generateRabFromSpec(params: {
  ownerUid: string;
  spec: RabInputSpec;
  template: ProjectTemplate | null;
  ahspList: MasterAhsp[];
  personalAhspList: MasterAhsp[];
  numberingFormat?: string;
  roundingStep?: number;
  existingSequence?: number;
}): { project: RabProject; document: RabDocument; groups: RabGroup[]; items: RabItem[] } {
  const { ownerUid, spec, template, ahspList, personalAhspList, numberingFormat = 'RAB/{YEAR}/{MONTH}/{SEQ}', roundingStep = 100, existingSequence = 1 } = params;
  const now = new Date().toISOString();
  const projectId = generateId('prj');
  const rabId = generateId('rab');

  const combined = new Map<string, { data: MasterAhsp; source: 'central' | 'personal' }>();
  if (spec.calculationMethod === 'automatic' || spec.calculationMethod === 'hybrid') {
    ahspList.forEach((a) => combined.set(a.code, { data: a, source: 'central' }));
  }
  if (spec.calculationMethod === 'hybrid' || spec.calculationMethod === 'manual') {
    personalAhspList.forEach((a) => combined.set(a.code, { data: a, source: 'personal' }));
  }

  const groups: RabGroup[] = [];
  const items: RabItem[] = [];

  if (spec.calculationMethod !== 'manual' && template && template.groups.length > 0) {
    template.groups.forEach((tg, gIdx) => {
      const groupId = generateId('grp');
      groups.push({ id: groupId, rabId, code: tg.code, name: tg.name, sortOrder: gIdx + 1 });
      tg.items.forEach((ti, iIdx) => {
        const ev = evaluateTemplateFormula(ti.formula, spec);
        const ref = ti.ahspCode ? combined.get(ti.ahspCode) : undefined;
        const components = ref ? ref.data.components.map((c) => ({ ...c })) : [];
        const unitPrice = components.length ? computeAhspUnitPrice(components) : 0;
        items.push({
          id: generateId('itm'),
          rabId,
          groupId,
          code: ti.code,
          name: ti.name,
          description: ti.description || ref?.data.description,
          volumeFormula: ev.formulaLabel,
          volume: ev.volume,
          unit: ti.unit,
          ahspCode: ti.ahspCode,
          ahspSource: ref ? ref.source : 'manual',
          components,
          unitPrice,
          totalPrice: ev.volume * unitPrice,
          needsInput: ev.needsInput || components.length === 0,
          warningMessage: ev.warningMessage || (components.length === 0 ? 'Referensi AHSP belum tersedia — masukkan harga satuan manual.' : undefined),
          notes: ti.notes || '',
          sortOrder: iIdx + 1,
        });
      });
    });
  } else {
    const groupId = generateId('grp');
    groups.push({ id: groupId, rabId, code: 'A', name: 'A. Pekerjaan Utama', sortOrder: 1 });
    items.push({
      id: generateId('itm'),
      rabId,
      groupId,
      code: 'A.1',
      name: 'Item Pekerjaan Manual (Edit atau tambah item)',
      volumeFormula: 'Input manual',
      volume: 1,
      unit: 'ls',
      ahspSource: 'manual',
      components: [],
      unitPrice: 0,
      totalPrice: 0,
      needsInput: true,
      warningMessage: 'Masukkan volume dan harga satuan.',
      sortOrder: 1,
    });
  }

  if (spec.additionalWorks.length > 0 || spec.customAdditionalItems.length > 0) {
    const gid = generateId('grp');
    groups.push({ id: gid, rabId, code: 'P', name: 'P. Pekerjaan Tambahan', sortOrder: groups.length + 1 });
    let idx = 1;
    for (const work of spec.additionalWorks) {
      items.push({ id: generateId('itm'), rabId, groupId: gid, code: `P.${idx}`, name: work, volumeFormula: 'Input manual', volume: 0, unit: 'ls', ahspSource: 'manual', components: [], unitPrice: 0, totalPrice: 0, needsInput: true, warningMessage: 'Lengkapi volume dan harga satuan.', sortOrder: idx++ });
    }
    for (const custom of spec.customAdditionalItems) {
      items.push({ id: generateId('itm'), rabId, groupId: gid, code: `P.${idx}`, name: custom.name, description: custom.notes, volumeFormula: 'Input kustom', volume: custom.volume || 0, unit: custom.unit || 'ls', ahspSource: 'manual', components: [], unitPrice: 0, totalPrice: 0, needsInput: true, warningMessage: 'Lengkapi harga satuan.', sortOrder: idx++ });
    }
  }

  const summary = recalculateRabSummary(items, spec.costSettings, roundingStep);
  const project: RabProject = {
    id: projectId,
    ownerUid,
    name: spec.projectName.trim(),
    ownerName: spec.projectOwner.trim(),
    clientName: spec.clientName.trim(),
    location: spec.projectLocation.trim(),
    categoryId: spec.projectCategoryId,
    categoryName: spec.projectCategoryName,
    description: spec.description,
    totalArea: spec.totalBuildingArea,
    footprintArea: spec.footprintArea,
    floors: spec.floors,
    calculationMethod: spec.calculationMethod,
    inputSpec: spec,
    latestRabId: rabId,
    createdAt: now,
    updatedAt: now,
  };
  const document: RabDocument = {
    id: rabId,
    ownerUid,
    projectId,
    documentNumber: generateDocumentNumber(numberingFormat, existingSequence),
    title: spec.projectName.trim(),
    projectOwner: spec.projectOwner.trim(),
    location: spec.projectLocation.trim(),
    date: spec.projectDate || now.slice(0, 10),
    preparedBy: spec.preparedBy.trim(),
    calculationMethod: spec.calculationMethod,
    currency: 'IDR',
    costSettings: spec.costSettings,
    ...summary,
    roundingStep,
    version: 1,
    notes: spec.notes,
    createdAt: now,
    updatedAt: now,
  };
  return { project, document, groups, items };
}
