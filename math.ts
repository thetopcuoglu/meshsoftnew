/**
 * Pure, deterministic functions for textile stock calculations.
 * All functions are side-effect-free and return new state.
 */

import {
  Pantone,
  PantoneMetadata,
  MaterialType,
  MaterialTotals,
  Transaction,
  ValidationError,
  Result,
} from "./types.js";
import { validateMaterialId } from "./materials.js";

/**
 * Creates empty material totals (all zeros)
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
 * - kalan = max(gelen - kesilen, 0)
 * - acik = max(verilen - gelen, 0)
 * - ihtiyac = max(alinan - kesilen, 0)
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
 * Creates a new Pantone object with given metadata
 */
export function createPantone(
  id: string,
  metadata: PantoneMetadata
): Pantone {
  return {
    id,
    metadata,
    enabledMaterials: new Set<MaterialType>(),
    materials: {},
    overallTotals: createEmptyTotals(),
  };
}

/**
 * Enables one or more material types for a Pantone (immutable)
 * Returns new Pantone with materials enabled and initialized
 * Validates that materials exist in the registry
 */
export function enableMaterials(
  pantone: Pantone,
  materials: MaterialType[]
): Pantone {
  // Validate all materials exist in registry
  for (const mat of materials) {
    const validation = validateMaterialId(mat);
    if (!validation.valid) {
      throw new Error(validation.error || `Geçersiz malzeme: ${mat}`);
    }
  }

  const newEnabled = new Set(pantone.enabledMaterials);
  const newMaterials = { ...pantone.materials };

  for (const mat of materials) {
    if (!newEnabled.has(mat)) {
      newEnabled.add(mat);
      newMaterials[mat] = createEmptyTotals();
    }
  }

  return {
    ...pantone,
    enabledMaterials: newEnabled,
    materials: newMaterials,
  };
}

/**
 * Validates a transaction before recording
 */
function validateTransaction(
  pantone: Pantone,
  materialType: MaterialType,
  kg: number
): ValidationError[] {
  const errors: ValidationError[] = [];

  if (kg <= 0) {
    errors.push({ field: "kg", message: "Quantity must be greater than 0" });
  }

  if (!pantone.enabledMaterials.has(materialType)) {
    errors.push({
      field: "materialType",
      message: `Material type "${materialType}" is not enabled for this Pantone`,
    });
  }

  return errors;
}

/**
 * Records a new transaction and updates Pantone totals (immutable)
 * Validates kg > 0 and material is enabled
 * Flags warning if KESILEN > GELEN (cutting more than received)
 */
export function recordTransaction(
  pantone: Pantone,
  transaction: Transaction
): Result<Pantone> {
  const errors = validateTransaction(
    pantone,
    transaction.materialType,
    transaction.kg
  );

  if (errors.length > 0) {
    return { success: false, errors };
  }

  // Apply transaction delta
  const updated = applyTransactionDelta(pantone, transaction, 1);
  const warnings: string[] = [];

  // Check if KESILEN > GELEN after this transaction
  const matTotals = updated.materials[transaction.materialType];
  if (matTotals && matTotals.kesilenKg > matTotals.gelenKg) {
    warnings.push(
      `Warning: Material "${transaction.materialType}" has kesilenKg (${matTotals.kesilenKg}) > gelenKg (${matTotals.gelenKg})`
    );
  }

  return {
    success: true,
    data: updated,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

/**
 * Updates an existing transaction using idempotent delta math:
 * 1. Remove the old transaction's effect (negative delta)
 * 2. Apply the new transaction's effect (positive delta)
 */
export function updateTransaction(
  pantone: Pantone,
  oldTransaction: Transaction,
  newTransaction: Transaction
): Result<Pantone> {
  // Validate new transaction
  const errors = validateTransaction(
    pantone,
    newTransaction.materialType,
    newTransaction.kg
  );

  if (errors.length > 0) {
    return { success: false, errors };
  }

  // Remove old effect, then apply new effect
  let updated = applyTransactionDelta(pantone, oldTransaction, -1);
  updated = applyTransactionDelta(updated, newTransaction, 1);

  const warnings: string[] = [];
  const matTotals = updated.materials[newTransaction.materialType];
  if (matTotals && matTotals.kesilenKg > matTotals.gelenKg) {
    warnings.push(
      `Warning: Material "${newTransaction.materialType}" has kesilenKg > gelenKg after update`
    );
  }

  return {
    success: true,
    data: updated,
    warnings: warnings.length > 0 ? warnings : undefined,
  };
}

/**
 * Soft deletes a transaction by removing its effect (negative delta)
 */
export function softDeleteTransaction(
  pantone: Pantone,
  transaction: Transaction
): Pantone {
  return applyTransactionDelta(pantone, transaction, -1);
}

/**
 * Applies a transaction delta to Pantone totals (internal helper)
 * @param multiplier 1 to add, -1 to remove
 */
function applyTransactionDelta(
  pantone: Pantone,
  tx: Transaction,
  multiplier: 1 | -1
): Pantone {
  const material = pantone.materials[tx.materialType];
  if (!material) {
    return pantone; // Material not enabled, no-op
  }

  const delta = tx.kg * multiplier;
  const updated = { ...material };

  // Apply delta to the appropriate field based on transaction type
  switch (tx.type) {
    case "ALINAN":
      updated.alinanKg += delta;
      break;
    case "VERILEN":
      updated.verilenKg += delta;
      break;
    case "GELEN":
      updated.gelenKg += delta;
      break;
    case "KESILEN":
      updated.kesilenKg += delta;
      break;
  }

  // Recompute derived fields
  const withDerived = computeDerivedFields(updated);

  // Update materials
  const newMaterials = {
    ...pantone.materials,
    [tx.materialType]: withDerived,
  };

  // Recompute overall totals
  const overallTotals = sumMaterialTotals(
    Array.from(pantone.enabledMaterials).map((m) => newMaterials[m]!)
  );

  return {
    ...pantone,
    materials: newMaterials,
    overallTotals,
  };
}

/**
 * Recomputes Pantone totals from scratch by folding all transactions.
 * Three-step process:
 * 1. Fold all transactions into raw per-bucket kg fields (alinan, verilen, gelen, kesilen)
 * 2. Derive per-bucket fields (kalan, acik, ihtiyac) for each material
 * 3. Sum ALL fields (including derived) across buckets to produce overall totals
 *
 * This ensures overall.kalanKg = sum(material.kalanKg), NOT max(sum(gelen) - sum(kesilen), 0)
 */
export function recomputePantoneTotals(
  pantone: Pantone,
  transactions: Transaction[]
): Pantone {
  // Step 1: Start with empty totals and fold transactions into raw kg fields
  const materials: Partial<Record<MaterialType, MaterialTotals>> = {};
  for (const mat of pantone.enabledMaterials) {
    materials[mat] = createEmptyTotals();
  }

  // Fold all non-deleted transactions
  for (const tx of transactions) {
    if (tx.isDeleted || !pantone.enabledMaterials.has(tx.materialType)) {
      continue;
    }

    const totals = materials[tx.materialType]!;

    switch (tx.type) {
      case "ALINAN":
        totals.alinanKg += tx.kg;
        break;
      case "VERILEN":
        totals.verilenKg += tx.kg;
        break;
      case "GELEN":
        totals.gelenKg += tx.kg;
        break;
      case "KESILEN":
        totals.kesilenKg += tx.kg;
        break;
    }
  }

  // Step 2: Derive per-bucket fields (kalan, acik, ihtiyac) for each material
  for (const mat of pantone.enabledMaterials) {
    materials[mat] = computeDerivedFields(materials[mat]!);
  }

  // Step 3: Sum ALL fields across buckets (sumMaterialTotals sums derived fields directly)
  const overallTotals = sumMaterialTotals(
    Array.from(pantone.enabledMaterials).map((m) => materials[m]!)
  );

  return {
    ...pantone,
    materials,
    overallTotals,
  };
}

/**
 * Sums multiple MaterialTotals into a single overall total.
 * IMPORTANT: Sums ALL fields including derived ones (kalan, acik, ihtiyac).
 * Does NOT recompute derived fields from sums - this preserves domain semantics.
 */
export function sumMaterialTotals(totals: MaterialTotals[]): MaterialTotals {
  const sum = createEmptyTotals();

  for (const t of totals) {
    sum.alinanKg += t.alinanKg;
    sum.verilenKg += t.verilenKg;
    sum.gelenKg += t.gelenKg;
    sum.kesilenKg += t.kesilenKg;
    // Sum derived fields directly (do NOT recompute)
    sum.kalanKg += t.kalanKg;
    sum.acikKg += t.acikKg;
    sum.ihtiyacKg += t.ihtiyacKg;
  }

  return sum;
}

/**
 * Helper to add two MaterialTotals objects (all fields)
 */
export function addTotals(a: MaterialTotals, b: MaterialTotals): MaterialTotals {
  return {
    alinanKg: a.alinanKg + b.alinanKg,
    verilenKg: a.verilenKg + b.verilenKg,
    gelenKg: a.gelenKg + b.gelenKg,
    kesilenKg: a.kesilenKg + b.kesilenKg,
    kalanKg: a.kalanKg + b.kalanKg,
    acikKg: a.acikKg + b.acikKg,
    ihtiyacKg: a.ihtiyacKg + b.ihtiyacKg,
  };
}

/**
 * Records multiple transactions in a single batch.
 * Returns new Pantone state with all transactions applied.
 * Warnings array contains any issues (e.g., KESILEN > GELEN).
 */
export function recordTransactionsBulk(
  pantone: Pantone,
  transactions: Transaction[]
): { pantone: Pantone; warnings: string[] } {
  let current = pantone;
  const warnings: string[] = [];

  for (const tx of transactions) {
    const result = recordTransaction(current, tx);
    if (!result.success) {
      throw new Error(`Transaction ${tx.id} failed: ${result.errors[0].message}`);
    }

    current = result.data;

    if (result.warnings) {
      warnings.push(...result.warnings);
    }
  }

  return { pantone: current, warnings };
}

/**
 * Checks if a transaction can be deleted (soft delete toggled).
 * Transactions can always be soft-deleted unless already deleted.
 */
export function isDeletable(tx: Transaction): boolean {
  return !tx.isDeleted;
}

/**
 * Toggles soft delete on a single transaction.
 * Applies delta math to update Pantone state.
 */
export function toggleSoftDelete(
  pantone: Pantone,
  tx: Transaction
): Pantone {
  if (tx.isDeleted) {
    // Un-delete: add the transaction back (positive delta)
    return applyTransactionDelta(pantone, tx, 1);
  } else {
    // Delete: remove the transaction (negative delta)
    return applyTransactionDelta(pantone, tx, -1);
  }
}

/**
 * Toggles soft delete on all transactions in a batch.
 * Used for bulk undo of product cuts.
 */
export function toggleSoftDeleteBatch(
  pantone: Pantone,
  transactions: Transaction[],
  batchId: string
): Pantone {
  let current = pantone;
  const batchTxs = transactions.filter((tx) => tx.batchId === batchId);

  for (const tx of batchTxs) {
    current = toggleSoftDelete(current, tx);
  }

  return current;
}
