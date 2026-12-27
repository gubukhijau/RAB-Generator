export type UserRole = 'admin' | 'customer';
export type AccountStatus = 'active' | 'suspended' | 'blocked';
export type SubscriptionStatus = 'trial' | 'active' | 'pending' | 'expired' | 'suspended';
export type CalculationMethod = 'automatic' | 'manual' | 'hybrid';
export type TemplateStatus = 'draft' | 'published' | 'archived';
export type TransactionStatus = 'pending' | 'paid' | 'expired' | 'failed';
export type ResourceType = 'material' | 'labor' | 'equipment';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  company?: string;
  address?: string;
  role: UserRole;
  accountStatus: AccountStatus;
  subscriptionPlanId?: string;
  subscriptionPlanName?: string;
  subscriptionStatus: SubscriptionStatus;
  subscriptionExpiresAt?: string;
  usageRabCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  description?: string;
  price: number;
  promoPrice?: number | null;
  durationDays: number;
  trialDays?: number;
  maxProjects?: number;
  maxRabDocs?: number;
  aiAllowance?: number;
  allowPdfExport?: boolean;
  allowExcelExport?: boolean;
  recommended?: boolean;
  active: boolean;
  features?: string[];
  updatedAt: string;
}

export interface PaymentTransaction {
  id: string;
  userId: string;
  userEmail?: string;
  planId: string;
  planName: string;
  amount: number;
  currency?: string;
  paymentMethod?: string;
  merchantRef: string;
  tripayReference?: string;
  checkoutUrl?: string;
  status: TransactionStatus;
  createdAt: string;
  updatedAt: string;
}

export interface MasterResource {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  price: number;
  source?: string;
  version: number;
  updatedAt: string;
  sourceId?: string;
}

export interface AhspComponent {
  resourceType: ResourceType;
  resourceId: string;
  code: string;
  name: string;
  unit: string;
  coefficient: number;
  unitPrice: number;
}

export interface MasterAhsp {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  description?: string;
  components: AhspComponent[];
  version: number;
  updatedAt: string;
  sourceId?: string;
  sourceVersion?: number;
}

export interface ProjectCategory {
  id: string;
  code: string;
  name: string;
  description?: string;
  active: boolean;
  sortOrder?: number;
  updatedAt: string;
}

export interface TemplateWorkItem {
  id: string;
  code: string;
  name: string;
  description?: string;
  unit: string;
  formula: string;
  ahspCode?: string;
  qualityMultiplier?: 'economical' | 'standard' | 'premium';
  requiredInput?: string;
  conditionField?: string;
  conditionValue?: string;
  notes?: string;
}

export interface TemplateWorkGroup {
  id: string;
  code: string;
  name: string;
  items: TemplateWorkItem[];
}

export interface ProjectTemplate {
  id: string;
  code: string;
  name: string;
  categoryId: string;
  description?: string;
  status: TemplateStatus;
  version: number;
  groups: TemplateWorkGroup[];
  requiredDimensions?: string[];
  optionalDimensions?: string[];
  updatedAt: string;
  sourceId?: string;
}

export interface FloorDimension {
  floorNumber: number;
  label: string;
  area: number;
}

export interface CustomRoom {
  id: string;
  name: string;
  width: number;
  length: number;
  height: number;
  floorLocation: number;
}

export interface CostSettingItem {
  mode: 'percent' | 'fixed';
  value: number;
  base?: 'directCost' | 'subtotalWithOverhead' | 'subtotalWithProfit' | 'subtotalBeforeTax';
}

export interface RabCostSettings {
  overhead: CostSettingItem;
  profit: CostSettingItem;
  contingency: CostSettingItem;
  tax: CostSettingItem;
  transportationCost: number;
  administrationCost: number;
  discount: number;
  additionalCost: number;
}

export interface RabInputSpec {
  projectName: string;
  projectOwner: string;
  clientName: string;
  projectLocation: string;
  projectCategoryId: string;
  projectCategoryName: string;
  description: string;
  projectDate: string;
  preparedBy: string;
  notes: string;
  buildingWidth: number;
  buildingLength: number;
  floors: number;
  floorHeight: number;
  ceilingHeight: number;
  landArea: number;
  footprintArea: number;
  floorAreas: FloorDimension[];
  totalBuildingArea: number;
  bedrooms: number;
  bathrooms: number;
  livingRooms: number;
  familyRooms: number;
  kitchens: number;
  diningRooms: number;
  garages: number;
  balconies: number;
  storageRooms: number;
  otherRooms: string;
  customRooms: CustomRoom[];
  foundationType: string;
  structureType: string;
  wallType: string;
  roofType: string;
  roofShape: string;
  customStructureNote: string;
  foundationLengthM: number;
  foundationWidthM: number;
  foundationDepthM: number;
  wallOpeningAreaM2: number;
  roofSlopeDeg: number;
  buildingQuality: 'economical' | 'standard' | 'premium';
  floorFinish: string;
  ceilingFinish: string;
  paintingType: string;
  doorType: string;
  windowType: string;
  customFinishingNote: string;
  electricalCapacity: string;
  waterSource: string;
  wastewaterSystem: string;
  additionalWorks: string[];
  customAdditionalItems: { id: string; name: string; unit: string; volume: number; notes?: string }[];
  calculationMethod: CalculationMethod;
  templateId?: string;
  costSettings: RabCostSettings;
}

export interface RabProject {
  id: string;
  ownerUid: string;
  name: string;
  ownerName: string;
  clientName: string;
  location: string;
  categoryId: string;
  categoryName: string;
  description: string;
  totalArea: number;
  footprintArea: number;
  floors: number;
  calculationMethod: CalculationMethod;
  inputSpec?: RabInputSpec;
  latestRabId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RabDocument {
  id: string;
  ownerUid: string;
  projectId: string;
  documentNumber: string;
  title: string;
  projectOwner: string;
  location: string;
  date: string;
  preparedBy: string;
  calculationMethod: CalculationMethod;
  currency: string;
  costSettings: RabCostSettings;
  directCost: number;
  overheadAmount: number;
  profitAmount: number;
  contingencyAmount: number;
  transportationCost: number;
  administrationCost: number;
  additionalCost: number;
  discount: number;
  subtotalBeforeTax: number;
  taxAmount: number;
  grandTotal: number;
  roundedTotal: number;
  roundingStep: number;
  warningsCount: number;
  version: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RabGroup {
  id: string;
  rabId: string;
  code: string;
  name: string;
  sortOrder: number;
}

export interface RabItem {
  id: string;
  rabId: string;
  groupId: string;
  code: string;
  name: string;
  description?: string;
  volumeFormula: string;
  volume: number;
  unit: string;
  ahspCode?: string;
  ahspSource?: 'central' | 'personal' | 'manual';
  components: AhspComponent[];
  unitPrice: number;
  totalPrice: number;
  needsInput?: boolean;
  warningMessage?: string;
  notes?: string;
  sortOrder: number;
}

export interface LocalHistoryEntry {
  id: string;
  ownerUid: string;
  entityType: 'project' | 'rab' | 'backup' | 'database' | 'template';
  entityId: string;
  action: string;
  summary: string;
  snapshotTotal?: number;
  createdAt: string;
}

export interface LocalAppSetting {
  key: string;
  value: unknown;
  updatedAt: string;
}
