/**
 * Types for the web app that extend the math library types.
 */

// Dynamic material type (string-based)
export type MaterialType = string;
export type TransactionType = 'ALINAN' | 'VERILEN' | 'GELEN' | 'KESILEN';

export interface PantoneMetadata {
  pantoneCode: string;
  name?: string;
  colorHex?: string;
}

export interface MaterialTotals {
  alinanKg: number;
  verilenKg: number;
  gelenKg: number;
  kesilenKg: number;
  kalanKg: number;
  acikKg: number;
  ihtiyacKg: number;
}

export interface Pantone {
  id: string;
  metadata: PantoneMetadata;
  enabledMaterials: Set<MaterialType>;
  materials: Partial<Record<MaterialType, MaterialTotals>>;
  overallTotals: MaterialTotals;
  image?: string; // base64 encoded image (UI addition)
  createdAt: Date; // UI addition
  updatedAt: Date; // UI addition
}

export interface Transaction {
  id: string;
  fabricId: string;
  materialType: MaterialType;
  type: TransactionType;
  kg: number;
  date: Date;
  isDeleted?: boolean;
  // Optional tracking fields
  batchId?: string; // Links related transactions (e.g., product cut)
  pieces?: number; // Target pieces for product cuts
  productId?: string; // Product used for cut
  productName?: string; // Product name (denormalized for display)
  note?: string; // User notes
  userId?: string; // Who created this transaction
}

export interface ProductComponent {
  materialId: string; // Dynamic material ID from Firestore
  gramsPerPiece: number;
  wastePct: number;
}

export interface Product {
  id: string;
  name: string;
  components: ProductComponent[];
  createdAt: Date; // UI addition
  updatedAt: Date; // UI addition
}

export interface PiecesCalculation {
  pieces: number;
  breakdown: ComponentBreakdown[];
  bottleneck: MaterialType;
}

export interface ComponentBreakdown {
  materialType: MaterialType;
  availableKg: number;
  gramsPerPiece: number;
  wastePct: number;
  effectiveGramsPerPiece: number;
  pieces: number;
}

// UI-specific types
export interface PantoneWithTransactions extends Pantone {
  transactionCount: number;
}

// Labels for transaction types (Turkish)
export const TRANSACTION_LABELS: Record<TransactionType, string> = {
  ALINAN: 'Alınan (müşteri talebi)',
  VERILEN: 'Verilen (kumaşçıya sipariş)',
  GELEN: 'Gelen',
  KESILEN: 'Kesilen',
};

// Dynamic material labels registry
// This is a simple in-memory registry seeded with defaults
// In production, this could be synchronized with the backend
const MATERIAL_REGISTRY: Record<string, string> = {
  suprem: 'Suprem',
  ikiIplik: 'İki İplik',
  ribana: 'Ribana',
  kaskorse: 'Kaşkorse',
};

/**
 * Get label for a material type
 */
export function getMaterialLabel(materialType: MaterialType): string {
  return MATERIAL_REGISTRY[materialType] || materialType;
}

/**
 * Get all material labels as a map
 */
export function getAllMaterialLabels(): Record<MaterialType, string> {
  return { ...MATERIAL_REGISTRY };
}

/**
 * Register a custom material label (for extensibility)
 */
export function registerMaterialLabel(id: string, label: string): void {
  MATERIAL_REGISTRY[id] = label;
}

// Backward compatibility: Export as const for existing code
export const MATERIAL_LABELS = getAllMaterialLabels();

// Color mapping for transaction types
export const TRANSACTION_COLORS: Record<TransactionType, string> = {
  ALINAN: 'bg-blue-100 text-blue-800',
  VERILEN: 'bg-purple-100 text-purple-800',
  GELEN: 'bg-green-100 text-green-800',
  KESILEN: 'bg-orange-100 text-orange-800',
};

// Cut Batch types
export interface CutBatchMaterial {
  materialId: MaterialType;
  kgApplied: number;
  kgAuto: number;
  remainingBefore: number;
  remainingAfter: number;
}

export interface CutBatch {
  id: string;
  pantoneId: string;
  productId: string;
  productName: string;
  qtyRequested: number;
  bottleneck: MaterialType;
  perMaterial: CutBatchMaterial[];
  createdAt: Date;
  isDeleted?: boolean;
  userId?: string;
  note?: string;
}
