/**
 * Cut Batch model and operations for tracking past cuts
 */

import type { MaterialType } from './types.js';

/**
 * Per-material cut details in a batch
 */
export interface CutBatchMaterial {
  materialId: MaterialType;
  kgApplied: number; // Actual kg cut (may differ from auto if manually overridden)
  kgAuto: number; // Auto-calculated kg for reference
  remainingBefore: number; // Stock before cut
  remainingAfter: number; // Stock after cut
}

/**
 * Cut batch record
 */
export interface CutBatch {
  id: string;
  pantoneId: string;
  productId: string;
  productName: string; // Denormalized for display
  qtyRequested: number; // Pieces requested
  bottleneck: MaterialType; // Which material limited production
  perMaterial: CutBatchMaterial[];
  createdAt: Date;
  isDeleted?: boolean; // Soft delete for undo
  userId?: string; // Optional user tracking
  note?: string; // Optional notes
}

/**
 * Create a new cut batch from cut operation data
 */
export function createCutBatch(params: {
  id: string;
  pantoneId: string;
  productId: string;
  productName: string;
  qtyRequested: number;
  bottleneck: MaterialType;
  perMaterial: CutBatchMaterial[];
  userId?: string;
  note?: string;
}): CutBatch {
  return {
    ...params,
    createdAt: new Date(),
    isDeleted: false,
  };
}

/**
 * Soft delete a cut batch (for undo)
 */
export function softDeleteCutBatch(batch: CutBatch): CutBatch {
  return {
    ...batch,
    isDeleted: true,
  };
}

/**
 * Filter cut batches by various criteria
 */
export interface CutBatchFilter {
  pantoneId?: string;
  productId?: string;
  materialId?: MaterialType;
  startDate?: Date;
  endDate?: Date;
  includeDeleted?: boolean;
}

/**
 * Filter cut batches
 */
export function filterCutBatches(
  batches: CutBatch[],
  filter: CutBatchFilter
): CutBatch[] {
  return batches.filter((batch) => {
    // Exclude deleted unless explicitly requested
    if (!filter.includeDeleted && batch.isDeleted) {
      return false;
    }

    // Filter by pantone
    if (filter.pantoneId && batch.pantoneId !== filter.pantoneId) {
      return false;
    }

    // Filter by product
    if (filter.productId && batch.productId !== filter.productId) {
      return false;
    }

    // Filter by material (batch must include this material)
    if (filter.materialId) {
      const hasMaterial = batch.perMaterial.some(
        (m) => m.materialId === filter.materialId
      );
      if (!hasMaterial) {
        return false;
      }
    }

    // Filter by date range
    if (filter.startDate && batch.createdAt < filter.startDate) {
      return false;
    }
    if (filter.endDate && batch.createdAt > filter.endDate) {
      return false;
    }

    return true;
  });
}

/**
 * Sort cut batches (most recent first by default)
 */
export function sortCutBatches(
  batches: CutBatch[],
  sortBy: 'date' | 'product' | 'qty' = 'date',
  order: 'asc' | 'desc' = 'desc'
): CutBatch[] {
  const sorted = [...batches];

  sorted.sort((a, b) => {
    let comparison = 0;

    switch (sortBy) {
      case 'date':
        comparison = a.createdAt.getTime() - b.createdAt.getTime();
        break;
      case 'product':
        comparison = a.productName.localeCompare(b.productName, 'tr');
        break;
      case 'qty':
        comparison = a.qtyRequested - b.qtyRequested;
        break;
    }

    return order === 'asc' ? comparison : -comparison;
  });

  return sorted;
}

/**
 * Get total kg cut for a specific material across batches
 */
export function getTotalCutKgByMaterial(
  batches: CutBatch[],
  materialId: MaterialType
): number {
  return batches
    .filter((b) => !b.isDeleted)
    .reduce((total, batch) => {
      const material = batch.perMaterial.find((m) => m.materialId === materialId);
      return total + (material?.kgApplied || 0);
    }, 0);
}

/**
 * Get cut statistics for a pantone
 */
export interface CutStatistics {
  totalBatches: number;
  totalPieces: number;
  totalKgByMaterial: Record<MaterialType, number>;
  mostUsedProduct: string | null;
  averagePiecesPerBatch: number;
}

export function getCutStatistics(batches: CutBatch[]): CutStatistics {
  const activeBatches = batches.filter((b) => !b.isDeleted);

  if (activeBatches.length === 0) {
    return {
      totalBatches: 0,
      totalPieces: 0,
      totalKgByMaterial: {},
      mostUsedProduct: null,
      averagePiecesPerBatch: 0,
    };
  }

  // Total pieces
  const totalPieces = activeBatches.reduce(
    (sum, b) => sum + b.qtyRequested,
    0
  );

  // Total kg by material
  const totalKgByMaterial: Record<string, number> = {};
  activeBatches.forEach((batch) => {
    batch.perMaterial.forEach((m) => {
      totalKgByMaterial[m.materialId] =
        (totalKgByMaterial[m.materialId] || 0) + m.kgApplied;
    });
  });

  // Most used product
  const productCounts: Record<string, number> = {};
  activeBatches.forEach((batch) => {
    productCounts[batch.productName] =
      (productCounts[batch.productName] || 0) + 1;
  });
  const mostUsedProduct =
    Object.entries(productCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  return {
    totalBatches: activeBatches.length,
    totalPieces,
    totalKgByMaterial,
    mostUsedProduct,
    averagePiecesPerBatch: totalPieces / activeBatches.length,
  };
}
