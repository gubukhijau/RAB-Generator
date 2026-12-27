import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_RAB_SETTINGS,
  DEFAULT_SEO_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_SYSTEM_SETTINGS,
  DEFAULT_TRIPAY_PUBLIC_SETTINGS,
} from '../config/constants';
import { db, handleFirestoreError, OperationType } from '../config/firebase';
import {
  getReferenceAhsp,
  getReferenceCategories,
  getReferenceEquipment,
  getReferenceLabor,
  getReferenceMaterials,
  getReferencePlans,
  getReferenceTemplates,
} from '../database/seedCentralData';
import type {
  MasterAhsp,
  MasterResource,
  PaymentTransaction,
  ProjectCategory,
  ProjectTemplate,
  SubscriptionPlan,
  UserProfile,
} from '../types';

export async function listUsers(max = 100): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(max)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function updateUserByAdmin(uid: string, patch: Partial<UserProfile>): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), { ...patch, updatedAt: new Date().toISOString() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateOwnProfile(
  uid: string,
  patch: Pick<UserProfile, 'displayName' | 'phone' | 'company' | 'address'>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: patch.displayName.slice(0, 120),
      phone: (patch.phone || '').slice(0, 40),
      company: (patch.company || '').slice(0, 160),
      address: (patch.address || '').slice(0, 300),
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function incrementOwnRabUsage(uid: string, currentCount = 0): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), { usageRabCount: currentCount + 1, updatedAt: new Date().toISOString() });
  } catch {
    // Non-fatal offline
  }
}

export async function listSubscriptionPlans(max = 50): Promise<SubscriptionPlan[]> {
  try {
    const snap = await getDocs(query(collection(db, 'subscription_plans'), limit(max)));
    return snap.docs.map((d) => d.data() as SubscriptionPlan).sort((a, b) => a.price - b.price);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'subscription_plans');
  }
}

export async function saveSubscriptionPlan(plan: SubscriptionPlan): Promise<void> {
  try {
    await setDoc(doc(db, 'subscription_plans', plan.id), { ...plan, updatedAt: new Date().toISOString() });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `subscription_plans/${plan.id}`);
  }
}

export async function deleteSubscriptionPlan(planId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'subscription_plans', planId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `subscription_plans/${planId}`);
  }
}

export async function listAllTransactions(max = 100): Promise<PaymentTransaction[]> {
  try {
    const snap = await getDocs(query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(max)));
    return snap.docs.map((d) => d.data() as PaymentTransaction);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'transactions');
  }
}

export async function listUserTransactions(uid: string, max = 50): Promise<PaymentTransaction[]> {
  try {
    const snap = await getDocs(query(collection(db, 'transactions'), where('userId', '==', uid), limit(max)));
    return snap.docs.map((d) => d.data() as PaymentTransaction).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'transactions');
  }
}

export async function createPendingTransaction(tx: PaymentTransaction): Promise<void> {
  try {
    await setDoc(doc(db, 'transactions', tx.id), tx);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `transactions/${tx.id}`);
  }
}

export async function updateTransactionByAdmin(txId: string, patch: Partial<PaymentTransaction>): Promise<void> {
  try {
    await updateDoc(doc(db, 'transactions', txId), { ...patch, updatedAt: new Date().toISOString() });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `transactions/${txId}`);
  }
}

type ResourceCollection = 'materials' | 'labor' | 'equipment';

export async function listMasterResources(col: ResourceCollection, max = 300): Promise<MasterResource[]> {
  try {
    const snap = await getDocs(query(collection(db, col), limit(max)));
    return snap.docs.map((d) => d.data() as MasterResource).sort((a, b) => a.code.localeCompare(b.code));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, col);
  }
}

export async function saveMasterResource(col: ResourceCollection, item: MasterResource): Promise<void> {
  try {
    await setDoc(doc(db, col, item.id), { ...item, updatedAt: new Date().toISOString() });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${col}/${item.id}`);
  }
}

export async function deleteMasterResource(col: ResourceCollection, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, col, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `${col}/${id}`);
  }
}

export async function listMasterAhsp(max = 200): Promise<MasterAhsp[]> {
  try {
    const snap = await getDocs(query(collection(db, 'ahsp'), limit(max)));
    return snap.docs.map((d) => d.data() as MasterAhsp).sort((a, b) => a.code.localeCompare(b.code));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'ahsp');
  }
}

export async function saveMasterAhsp(item: MasterAhsp): Promise<void> {
  try {
    await setDoc(doc(db, 'ahsp', item.id), { ...item, updatedAt: new Date().toISOString() });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `ahsp/${item.id}`);
  }
}

export async function deleteMasterAhsp(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'ahsp', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `ahsp/${id}`);
  }
}

export async function listProjectCategories(max = 50): Promise<ProjectCategory[]> {
  try {
    const snap = await getDocs(query(collection(db, 'project_categories'), limit(max)));
    return snap.docs.map((d) => d.data() as ProjectCategory).sort((a, b) => (a.sortOrder || 99) - (b.sortOrder || 99));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'project_categories');
  }
}

export async function saveProjectCategory(cat: ProjectCategory): Promise<void> {
  try {
    await setDoc(doc(db, 'project_categories', cat.id), { ...cat, updatedAt: new Date().toISOString() });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `project_categories/${cat.id}`);
  }
}

export async function deleteProjectCategory(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'project_categories', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `project_categories/${id}`);
  }
}

export async function listProjectTemplates(max = 100): Promise<ProjectTemplate[]> {
  try {
    const snap = await getDocs(query(collection(db, 'project_templates'), limit(max)));
    return snap.docs.map((d) => d.data() as ProjectTemplate).sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'project_templates');
  }
}

export async function saveProjectTemplate(tpl: ProjectTemplate): Promise<void> {
  try {
    await setDoc(doc(db, 'project_templates', tpl.id), { ...tpl, updatedAt: new Date().toISOString() });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `project_templates/${tpl.id}`);
  }
}

export async function deleteProjectTemplate(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'project_templates', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `project_templates/${id}`);
  }
}

export async function getSettingDoc<T extends Record<string, unknown>>(
  key: 'site' | 'seo' | 'rab' | 'system' | 'tripay_public',
  fallback: T
): Promise<T> {
  try {
    const snap = await getDoc(doc(db, 'settings', key));
    if (!snap.exists()) return fallback;
    const raw = snap.data() as { data?: Partial<T> };
    return { ...fallback, ...(raw.data || {}) };
  } catch {
    return fallback;
  }
}

export async function saveSettingDoc(
  key: 'site' | 'seo' | 'rab' | 'system' | 'tripay_public',
  data: Record<string, unknown>
): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', key), { key, data, updatedAt: new Date().toISOString() });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `settings/${key}`);
  }
}

export async function seedCentralReferenceDatabase(): Promise<void> {
  try {
    const batch = writeBatch(db);
    const ts = new Date().toISOString();
    getReferencePlans().forEach((p) => batch.set(doc(db, 'subscription_plans', p.id), p));
    getReferenceCategories().forEach((c) => batch.set(doc(db, 'project_categories', c.id), c));
    getReferenceMaterials().forEach((m) => batch.set(doc(db, 'materials', m.id), m));
    getReferenceLabor().forEach((l) => batch.set(doc(db, 'labor', l.id), l));
    getReferenceEquipment().forEach((e) => batch.set(doc(db, 'equipment', e.id), e));
    getReferenceAhsp().forEach((a) => batch.set(doc(db, 'ahsp', a.id), a));
    getReferenceTemplates().forEach((t) => batch.set(doc(db, 'project_templates', t.id), t));
    batch.set(doc(db, 'settings', 'site'), { key: 'site', data: DEFAULT_SITE_SETTINGS, updatedAt: ts });
    batch.set(doc(db, 'settings', 'seo'), { key: 'seo', data: DEFAULT_SEO_SETTINGS, updatedAt: ts });
    batch.set(doc(db, 'settings', 'rab'), { key: 'rab', data: DEFAULT_RAB_SETTINGS, updatedAt: ts });
    batch.set(doc(db, 'settings', 'system'), { key: 'system', data: DEFAULT_SYSTEM_SETTINGS, updatedAt: ts });
    batch.set(doc(db, 'settings', 'tripay_public'), { key: 'tripay_public', data: DEFAULT_TRIPAY_PUBLIC_SETTINGS, updatedAt: ts });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'batch_seed_central');
  }
}
