import { z } from 'zod';
import { BACKUP_SCHEMA_VERSION } from '../config/constants';
import { getCustomerDb, logLocalHistory } from './localDb';

const backupSchema = z.object({
  schemaVersion: z.string(),
  app: z.literal('RAB_GENERATOR'),
  exportedAt: z.string(),
  ownerUid: z.string(),
  tables: z.object({
    projects: z.array(z.record(z.string(), z.unknown())),
    rab_documents: z.array(z.record(z.string(), z.unknown())),
    rab_groups: z.array(z.record(z.string(), z.unknown())),
    rab_items: z.array(z.record(z.string(), z.unknown())),
    materials: z.array(z.record(z.string(), z.unknown())),
    labor: z.array(z.record(z.string(), z.unknown())),
    equipment: z.array(z.record(z.string(), z.unknown())),
    ahsp_personal: z.array(z.record(z.string(), z.unknown())),
    personal_templates: z.array(z.record(z.string(), z.unknown())),
    app_settings: z.array(z.record(z.string(), z.unknown())),
    local_history: z.array(z.record(z.string(), z.unknown())),
  }),
});

export async function createLocalBackupJson(uid: string): Promise<string> {
  const db = getCustomerDb(uid);
  const now = new Date().toISOString();
  const payload = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: 'RAB_GENERATOR' as const,
    exportedAt: now,
    ownerUid: uid,
    tables: {
      projects: await db.projects.toArray(),
      rab_documents: await db.rab_documents.toArray(),
      rab_groups: await db.rab_groups.toArray(),
      rab_items: await db.rab_items.toArray(),
      materials: await db.materials.toArray(),
      labor: await db.labor.toArray(),
      equipment: await db.equipment.toArray(),
      ahsp_personal: await db.ahsp_personal.toArray(),
      personal_templates: await db.personal_templates.toArray(),
      app_settings: await db.app_settings.toArray(),
      local_history: await db.local_history.toArray(),
    },
  };
  await db.app_settings.put({ key: 'last_backup_at', value: now, updatedAt: now });
  await logLocalHistory(uid, {
    entityType: 'backup',
    entityId: 'local-backup',
    action: 'Ekspor Backup',
    summary: `Backup JSON dibuat (${payload.tables.projects.length} proyek, ${payload.tables.rab_documents.length} RAB).`,
  });
  return JSON.stringify(payload, null, 2);
}

export async function restoreLocalBackupJson(
  uid: string,
  jsonText: string
): Promise<{ restoredCounts: Record<string, number>; skippedDuplicates: number }> {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    throw new Error('File backup bukan format JSON yang valid.');
  }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success || parsed.data.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    throw new Error('Struktur atau versi file backup tidak kompatibel.');
  }
  const data = parsed.data;
  const db = getCustomerDb(uid);
  const restoredCounts: Record<string, number> = {};
  let skippedDuplicates = 0;

  async function mergeTable<T extends { id?: string; key?: string }>(
    table: { get: (id: string) => Promise<T | undefined>; put: (row: T) => Promise<unknown> },
    rows: Record<string, unknown>[],
    name: string,
    idField: 'id' | 'key' = 'id'
  ) {
    let inserted = 0;
    for (const row of rows) {
      const recordId = String(row[idField] || '');
      if (!recordId) continue;
      if (await table.get(recordId)) {
        skippedDuplicates += 1;
        continue;
      }
      const normalized = { ...row } as T & { ownerUid?: string };
      if ('ownerUid' in row) normalized.ownerUid = uid;
      await table.put(normalized);
      inserted += 1;
    }
    restoredCounts[name] = inserted;
  }

  await mergeTable(db.projects, data.tables.projects, 'projects');
  await mergeTable(db.rab_documents, data.tables.rab_documents, 'rab_documents');
  await mergeTable(db.rab_groups, data.tables.rab_groups, 'rab_groups');
  await mergeTable(db.rab_items, data.tables.rab_items, 'rab_items');
  await mergeTable(db.materials, data.tables.materials, 'materials');
  await mergeTable(db.labor, data.tables.labor, 'labor');
  await mergeTable(db.equipment, data.tables.equipment, 'equipment');
  await mergeTable(db.ahsp_personal, data.tables.ahsp_personal, 'ahsp_personal');
  await mergeTable(db.personal_templates, data.tables.personal_templates, 'personal_templates');
  await mergeTable(db.app_settings, data.tables.app_settings, 'app_settings', 'key');
  await mergeTable(db.local_history, data.tables.local_history, 'local_history');

  await logLocalHistory(uid, {
    entityType: 'backup',
    entityId: 'local-restore',
    action: 'Restore Backup',
    summary: `Restore selesai (${restoredCounts.projects || 0} proyek baru, ${skippedDuplicates} duplikat dilewati).`,
  });
  return { restoredCounts, skippedDuplicates };
}

export function downloadTextFile(content: string, filename: string, mimeType = 'application/json') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
