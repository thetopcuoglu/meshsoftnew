/**
 * Production planning functions for "Cut by Product" workflow.
 * Pure functions that compute capacity and requirements from remaining stock (kalanKg).
 */

import type { Pantone, Product, MaterialType } from './types.js';
import { validateMaterialId } from './materials.js';

export interface MaterialCapacity {
  materialType: MaterialType;
  availableKg: number; // kalanKg for this material
  gramsPerPiece: number;
  wastePct: number;
  pieces: number; // max pieces from this material
}

export interface MaxPiecesResult {
  pieces: number; // min across all components
  bottleneck: MaterialType;
  breakdown: MaterialCapacity[];
}

export interface MaterialRequirement {
  materialType: MaterialType;
  remainingKg: number; // kalanKg
  requiredKg: number;
  exceeds: boolean; // true if required > remaining
}

export interface CutPlan {
  perMaterial: MaterialRequirement[];
  totalPiecesRequested: number;
  bottleneck: MaterialType;
}

/**
 * Computes maximum producible pieces from current remaining stock (kalanKg).
 * Uses the formula: pieces_c = floor(kalanKg * 1000 * (1 - wastePct/100) / gramsPerPiece)
 * Returns minimum across all components.
 */
export function maxPiecesFromRemaining(
  pantone: Pantone,
  product: Product
): MaxPiecesResult | { error: string } {
  // Validate product materials are enabled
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

    // Use kalanKg (remaining stock) = max(gelen - kesilen, 0)
    const availableKg = material.kalanKg;
    const availableGrams = availableKg * 1000;

    // Account for waste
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
 * Computes required kg per material: reqKg = qty * gramsPerPiece / (1 - wastePct/100) / 1000
 * Flags materials where required > remaining (but allows operation).
 */
export function planCutByProduct(
  pantone: Pantone,
  product: Product,
  quantity: number
): CutPlan | { error: string } {
  if (quantity <= 0) {
    return { error: 'Miktar 0\'dan büyük olmalı' };
  }

  // Validate product materials exist in registry and are enabled
  for (const comp of product.components) {
    // Check if material exists in registry
    const validation = validateMaterialId(comp.materialId);
    if (!validation.valid) {
      return {
        error: validation.error || `Geçersiz malzeme: ${comp.materialId}`,
      };
    }

    // Check if material is enabled for this Pantone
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

    // Required kg = quantity * gramsPerPiece / (1 - wastePct/100) / 1000
    const wasteMultiplier = 1 - comp.wastePct / 100;
    const requiredKg = (quantity * comp.gramsPerPiece) / wasteMultiplier / 1000;

    // Round to 3 decimal places
    const requiredKgRounded = Math.round(requiredKg * 1000) / 1000;

    // Check if this material is the bottleneck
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
