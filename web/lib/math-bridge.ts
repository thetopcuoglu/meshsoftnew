/**
 * Bridge to the pure math library.
 * This module provides a clean interface to the math functions without re-implementing them.
 * In production, this would import from a published npm package.
 *
 * For now, we implement the core logic inline but this MUST match the math library exactly.
 */

import type {
  Pantone,
  Transaction,
  MaterialType,
  MaterialTotals,
  Product,
  PiecesCalculation,
  ComponentBreakdown,
} from './types';

/**
 * Creates empty material totals
 */
export function createEmptyTotals(): MaterialTotals {
  return {
    alinanKg: 0,
    verilenKg: 0,
    gelenKg: 0,
    kesilenKg: 0,
    kalanKg: 0,
    acikKg: 0,
    ihtiyacKg: 0,
  };
}

/**
 * Computes derived fields from base fields
 */
export function computeDerivedFields(totals: MaterialTotals): MaterialTotals {
  return {
    ...totals,
    kalanKg: Math.max(totals.gelenKg - totals.kesilenKg, 0),
    acikKg: Math.max(totals.verilenKg - totals.gelenKg, 0),
    ihtiyacKg: Math.max(totals.alinanKg - totals.kesilenKg, 0),
  };
}

/**
 * Sums multiple MaterialTotals (including derived fields)
 */
export function sumMaterialTotals(totals: MaterialTotals[]): MaterialTotals {
  const sum = createEmptyTotals();

  for (const t of totals) {
    sum.alinanKg += t.alinanKg;
    sum.verilenKg += t.verilenKg;
    sum.gelenKg += t.gelenKg;
    sum.kesilenKg += t.kesilenKg;
    sum.kalanKg += t.kalanKg;
    sum.acikKg += t.acikKg;
    sum.ihtiyacKg += t.ihtiyacKg;
  }

  return sum;
}

/**
 * Creates a new Pantone
 */
export function createPantone(
  id: string,
  metadata: { pantoneCode: string; name?: string; colorHex?: string },
  enabledMaterials: MaterialType[],
  image?: string
): Pantone {
  const materials: Partial<Record<MaterialType, MaterialTotals>> = {};

  for (const mat of enabledMaterials) {
    materials[mat] = createEmptyTotals();
  }

  return {
    id,
    metadata,
    enabledMaterials: new Set(enabledMaterials),
    materials,
    overallTotals: createEmptyTotals(),
    image,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

/**
 * Applies a transaction delta to Pantone totals
 */
function applyTransactionDelta(
  pantone: Pantone,
  tx: Transaction,
  multiplier: 1 | -1
): Pantone {
  const material = pantone.materials[tx.materialType];
  if (!material) {
    return pantone;
  }

  const delta = tx.kg * multiplier;
  const updated = { ...material };

  switch (tx.type) {
    case 'ALINAN':
      updated.alinanKg += delta;
      break;
    case 'VERILEN':
      updated.verilenKg += delta;
      break;
    case 'GELEN':
      updated.gelenKg += delta;
      break;
    case 'KESILEN':
      updated.kesilenKg += delta;
      break;
  }

  const withDerived = computeDerivedFields(updated);

  const newMaterials = {
    ...pantone.materials,
    [tx.materialType]: withDerived,
  };

  const overallTotals = sumMaterialTotals(
    Array.from(pantone.enabledMaterials).map((m) => newMaterials[m]!)
  );

  return {
    ...pantone,
    materials: newMaterials,
    overallTotals,
    updatedAt: new Date(),
  };
}

/**
 * Records a transaction and returns new state
 */
export function recordTransaction(
  pantone: Pantone,
  transaction: Transaction
): { pantone: Pantone; warning?: string } {
  const updated = applyTransactionDelta(pantone, transaction, 1);

  // Check for warning
  const matTotals = updated.materials[transaction.materialType];
  let warning: string | undefined;

  if (matTotals && matTotals.kesilenKg > matTotals.gelenKg) {
    warning = `Uyarı: ${transaction.materialType} için kesilen (${matTotals.kesilenKg} kg) gelen miktardan (${matTotals.gelenKg} kg) fazla`;
  }

  return { pantone: updated, warning };
}

/**
 * Updates a transaction using idempotent delta math
 */
export function updateTransaction(
  pantone: Pantone,
  oldTx: Transaction,
  newTx: Transaction
): Pantone {
  let updated = applyTransactionDelta(pantone, oldTx, -1);
  updated = applyTransactionDelta(updated, newTx, 1);
  return updated;
}

/**
 * Soft deletes a transaction
 */
export function softDeleteTransaction(pantone: Pantone, tx: Transaction): Pantone {
  return applyTransactionDelta(pantone, tx, -1);
}

/**
 * Recomputes Pantone totals from transaction list
 */
export function recomputePantoneTotals(
  pantone: Pantone,
  transactions: Transaction[]
): Pantone {
  const materials: Partial<Record<MaterialType, MaterialTotals>> = {};
  for (const mat of pantone.enabledMaterials) {
    materials[mat] = createEmptyTotals();
  }

  // Fold transactions
  for (const tx of transactions) {
    if (tx.isDeleted || !pantone.enabledMaterials.has(tx.materialType)) {
      continue;
    }

    const totals = materials[tx.materialType]!;

    switch (tx.type) {
      case 'ALINAN':
        totals.alinanKg += tx.kg;
        break;
      case 'VERILEN':
        totals.verilenKg += tx.kg;
        break;
      case 'GELEN':
        totals.gelenKg += tx.kg;
        break;
      case 'KESILEN':
        totals.kesilenKg += tx.kg;
        break;
    }
  }

  // Derive per-material fields
  for (const mat of pantone.enabledMaterials) {
    materials[mat] = computeDerivedFields(materials[mat]!);
  }

  // Sum across materials
  const overallTotals = sumMaterialTotals(
    Array.from(pantone.enabledMaterials).map((m) => materials[m]!)
  );

  return {
    ...pantone,
    materials,
    overallTotals,
    updatedAt: new Date(),
  };
}

/**
 * Computes pieces for a product (BOM calculation)
 */
export function computePiecesForProduct(
  pantone: Pantone,
  product: Product
): PiecesCalculation | { error: string } {
  const breakdown: ComponentBreakdown[] = [];
  let minPieces = Infinity;
  let bottleneckMaterial = product.components[0].materialId;

  for (const component of product.components) {
    const material = pantone.materials[component.materialId];

    if (!material) {
      return { error: `Malzeme "${component.materialId}" etkin değil` };
    }

    const availableKg = material.kesilenKg;
    const availableGrams = availableKg * 1000;
    const wasteMultiplier = 1 - component.wastePct / 100;
    const usableGrams = availableGrams * wasteMultiplier;
    const pieces = Math.floor(usableGrams / component.gramsPerPiece);

    breakdown.push({
      materialType: component.materialId,
      availableKg,
      gramsPerPiece: component.gramsPerPiece,
      wastePct: component.wastePct,
      effectiveGramsPerPiece: component.gramsPerPiece / wasteMultiplier,
      pieces,
    });

    if (pieces < minPieces) {
      minPieces = pieces;
      bottleneckMaterial = component.materialId;
    }
  }

  return {
    pieces: minPieces === Infinity ? 0 : minPieces,
    breakdown,
    bottleneck: bottleneckMaterial,
  };
}

// ============================================================================
// Cut by Product Planning Functions
// ============================================================================

export interface MaterialCapacity {
  materialType: MaterialType;
  availableKg: number;
  gramsPerPiece: number;
  wastePct: number;
  pieces: number;
}

export interface MaxPiecesResult {
  pieces: number;
  bottleneck: MaterialType;
  breakdown: MaterialCapacity[];
}

export interface MaterialRequirement {
  materialType: MaterialType;
  remainingKg: number;
  requiredKg: number;
  exceeds: boolean;
}

export interface CutPlan {
  perMaterial: MaterialRequirement[];
  totalPiecesRequested: number;
  bottleneck: MaterialType;
}

/**
 * Computes maximum producible pieces from remaining stock (kalanKg).
 * Formula: pieces = floor(kalanKg * 1000 * (1 - wastePct/100) / gramsPerPiece)
 */
export function maxPiecesFromRemaining(
  pantone: Pantone,
  product: Product
): MaxPiecesResult | { error: string } {
  // Validate materials
  for (const comp of product.components) {
    if (!pantone.enabledMaterials.has(comp.materialId)) {
      return {
        error: `Ürün "${product.name}" için gerekli malzeme "${comp.materialId}" bu Pantone için etkin değil`,
      };
    }
  }

  const breakdown: MaterialCapacity[] = [];
  let minPieces = Infinity;
  let bottleneckMaterial = product.components[0].materialId;

  for (const comp of product.components) {
    const material = pantone.materials[comp.materialId];
    if (!material) {
      return { error: `Malzeme "${comp.materialId}" bulunamadı` };
    }

    // Use kalanKg (remaining after cuts)
    const availableKg = material.kalanKg;
    const availableGrams = availableKg * 1000;
    const wasteMultiplier = 1 - comp.wastePct / 100;
    const usableGrams = availableGrams * wasteMultiplier;
    const pieces = Math.floor(usableGrams / comp.gramsPerPiece);

    breakdown.push({
      materialType: comp.materialId,
      availableKg,
      gramsPerPiece: comp.gramsPerPiece,
      wastePct: comp.wastePct,
      pieces,
    });

    if (pieces < minPieces) {
      minPieces = pieces;
      bottleneckMaterial = comp.materialId;
    }
  }

  return {
    pieces: minPieces === Infinity ? 0 : minPieces,
    bottleneck: bottleneckMaterial,
    breakdown,
  };
}

/**
 * Plans a cut operation for a given quantity.
 * Computes: reqKg = qty * gramsPerPiece / (1 - wastePct/100) / 1000
 */
export function planCutByProduct(
  pantone: Pantone,
  product: Product,
  quantity: number
): CutPlan | { error: string } {
  if (quantity <= 0) {
    return { error: 'Miktar 0\'dan büyük olmalı' };
  }

  // Validate materials
  for (const comp of product.components) {
    if (!pantone.enabledMaterials.has(comp.materialId)) {
      return {
        error: `Ürün "${product.name}" için gerekli malzeme "${comp.materialId}" bu Pantone için etkin değil`,
      };
    }
  }

  const perMaterial: MaterialRequirement[] = [];
  let bottleneckMaterial = product.components[0].materialId;
  let minPiecesRatio = Infinity;

  for (const comp of product.components) {
    const material = pantone.materials[comp.materialId];
    if (!material) {
      return { error: `Malzeme "${comp.materialId}" bulunamadı` };
    }

    const remainingKg = material.kalanKg;
    const wasteMultiplier = 1 - comp.wastePct / 100;
    // Calculate required kg exactly for the requested quantity
    // Formula: requiredKg = (quantity * gramsPerPiece) / wasteMultiplier / 1000
    // We need to ensure this gives exactly 'quantity' pieces when reversed
    const requiredKg = (quantity * comp.gramsPerPiece) / wasteMultiplier / 1000;
    
    // Round to 6 decimal places for better precision (instead of 3)
    // This ensures that when we calculate pieces back from kg, we get the exact quantity
    const requiredKgRounded = Math.round(requiredKg * 1000000) / 1000000;

    const piecesRatio = remainingKg / requiredKgRounded;
    if (piecesRatio < minPiecesRatio) {
      minPiecesRatio = piecesRatio;
      bottleneckMaterial = comp.materialId;
    }

    perMaterial.push({
      materialType: comp.materialId,
      remainingKg,
      requiredKg: requiredKgRounded,
      exceeds: requiredKgRounded > remainingKg,
    });
  }

  return {
    perMaterial,
    totalPiecesRequested: quantity,
    bottleneck: bottleneckMaterial,
  };
}

/**
 * Records multiple transactions in a batch
 */
export function recordTransactionsBulk(
  pantone: Pantone,
  transactions: Transaction[]
): { pantone: Pantone; warnings: string[] } {
  let current = pantone;
  const warnings: string[] = [];

  for (const tx of transactions) {
    const result = recordTransaction(current, tx);
    current = result.pantone;

    if (result.warning) {
      warnings.push(result.warning);
    }
  }

  return { pantone: current, warnings };
}
