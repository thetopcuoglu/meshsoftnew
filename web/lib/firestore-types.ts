/**
 * Firestore-compatible types
 * These types represent the data structure as stored in Firestore
 */

import { Timestamp } from 'firebase/firestore';
import type { TransactionType, MaterialTotals } from './types';

/**
 * Fabric document in Firestore (replaces Pantone)
 */
export interface FabricDoc {
  pantoneCode: string;
  name?: string;
  colorHex?: string;
  photo?: string; // base64 or URL
  enabledMaterials: string[]; // Array instead of Set for Firestore
  totalsByType: Record<string, MaterialTotals>; // materialId -> totals
  totalsOverall: MaterialTotals;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/**
 * Material document in Firestore
 */
export interface MaterialDoc {
  id: string;
  label: string;
  createdAt: Timestamp;
}

/**
 * Product document in Firestore
 */
export interface ProductDoc {
  name: string;
  components: Array<{
    materialId: string;
    gramsPerPiece: number;
    wastePct: number;
  }>;
  isActive: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/**
 * Transaction document in Firestore
 */
export interface TransactionDoc {
  fabricId: string;
  materialId: string;
  type: TransactionType;
  kg: number;
  date: Timestamp;
  isDeleted: boolean;
  // Optional fields
  batchId?: string;
  pieces?: number;
  productId?: string;
  productName?: string;
  note?: string;
  userId?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/**
 * Cut Batch document in Firestore
 */
export interface CutBatchDoc {
  fabricId: string;
  productId: string;
  productName: string;
  qtyRequested: number;
  perMaterial: Array<{
    materialId: string;
    kgApplied: number;
    kgAuto: number;
    remainingBefore: number;
    remainingAfter: number;
  }>;
  bottleneck: string;
  isDeleted?: boolean;
  userId?: string;
  note?: string;
  createdAt: Timestamp;
  createdBy?: string;
}
