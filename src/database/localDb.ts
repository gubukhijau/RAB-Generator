import Dexie, { type Table } from 'dexie';
import type {
  LocalAppSetting,
  LocalHistoryEntry,
  MasterAhsp,
  MasterResource,
  ProjectTemplate,
  RabDocument,
  RabGroup,
  RabItem,
  RabProject,
} from '../types';

export class CustomerLocalDatabase extends Dexie {
  projects!: Table<RabProject, string>;
  rab_documents!: Table<RabDocument, string>;
  rab_groups!: Table<RabGroup, string>;
  rab_items!: Table<RabItem, string>;
  materials!: Table<MasterResource, string>;
  labor!: Table<MasterResource, string>;
  equipment!: Table<MasterResource, string>;
  ahsp_personal!: Table<MasterAhsp, string>;
  personal_templates!: Table<ProjectTemplate, string>;
  app_settings!: Table<LocalAppSetting, string>;
  local_history!: Table<LocalHistoryEntry, string>;

  constructor(uid: string) {
    const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_');
    super(`rab_generator_${safeUid}`);

    this.version(1).stores({
      projects: 'id, ownerUid, name, categoryId, updatedAt',
      rab_documents: 'id, ownerUid, projectId, documentNumber, updatedAt',
      rab_groups: 'id, rabId, sortOrder',
      rab_items: 'id, rabId, groupId, code, sortOrder',
      materials: 'id, code, name, category, updatedAt',
      labor: 'id, code, name, category, updatedAt',
      equipment: 'id, code, name, category, updatedAt',
      ahsp_personal: 'id, code, name, category, updatedAt',
      personal_templates: 'id, code, name, categoryId, status, updatedAt',
      app_settings: 'key, updatedAt',
      local_history: 'id, ownerUid, entityType, entityId, createdAt',
    });
  }
}

const dbCache = new Map<string, CustomerLocalDatabase>();

export function getCustomerDb(uid: string): CustomerLocalDatabase {
  const existing = dbCache.get(uid);
  if (existing) return existing;
  const instance = new CustomerLocalDatabase(uid);
  dbCache.set(uid, instance);
  return instance;
}

export async function logLocalHistory(
  uid: string,
  entry: Omit<LocalHistoryEntry, 'id' | 'ownerUid' | 'createdAt'>
): Promise<void> {
  const db = getCustomerDb(uid);
  await db.local_history.put({
    ...entry,
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ownerUid: uid,
    createdAt: new Date().toISOString(),
  });
}
