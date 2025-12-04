/**
 * Product BOM (Bill of Materials) calculations.
 * Pure functions for computing production capacity based on available stock.
 */

import {
  Pantone,
  Product,
  ProductComponent,
  PiecesCalculation,
  ComponentBreakdown,
  ValidationError,
  Result,
} from "./types.js";
import { validateMaterialId } from "./materials.js";

/**
 * Validates a product component
 */
function validateComponent(component: ProductComponent): ValidationError[] {
  const errors: ValidationError[] = [];

  // Validate material exists in registry
  const materialValidation = validateMaterialId(component.materialId);
  if (!materialValidation.valid) {
    errors.push({
      field: "materialId",
      message: materialValidation.error || `Geçersiz malzeme: ${component.materialId}`,
    });
  }

  if (component.gramsPerPiece <= 0) {
    errors.push({
      field: "gramsPerPiece",
      message: "gramsPerPiece must be greater than 0",
    });
  }

  if (component.wastePct < 0 || component.wastePct >= 50) {
    errors.push({
      field: "wastePct",
      message: "wastePct must be between 0 and 50 (exclusive of 50)",
    });
  }

  return errors;
}

/**
 * Validates a product and all its components
 */
export function validateProduct(product: Product): Result<Product> {
  const allErrors: ValidationError[] = [];

  if (product.components.length === 0) {
    allErrors.push({
      field: "components",
      message: "Product must have at least one component",
    });
  }

  for (let i = 0; i < product.components.length; i++) {
    const errors = validateComponent(product.components[i]);
    allErrors.push(
      ...errors.map((e) => ({
        field: `components[${i}].${e.field}`,
        message: e.message,
      }))
    );
  }

  if (allErrors.length > 0) {
    return { success: false, errors: allErrors };
  }

  return { success: true, data: product };
}

/**
 * Computes how many pieces can be produced for a product given available stock.
 *
 * For each component:
 *   - effectiveGrams = gramsPerPiece / (1 - wastePct/100)
 *   - availableGrams = kesilenKg * 1000
 *   - pieces = floor(availableGrams * (1 - wastePct/100) / gramsPerPiece)
 *
 * Returns the minimum pieces across all components (bottleneck) plus breakdown.
 *
 * Example:
 *   Component A: 100g/piece, 10% waste, 5kg available → 45 pieces
 *   Component B: 150g/piece, 5% waste, 8kg available → 50 pieces
 *   Result: 45 pieces (limited by Component A)
 */
export function computePiecesForProduct(
  pantone: Pantone,
  product: Product
): Result<PiecesCalculation> {
  // Validate product first
  const validation = validateProduct(product);
  if (!validation.success) {
    return validation;
  }

  const breakdown: ComponentBreakdown[] = [];
  let minPieces = Infinity;
  let bottleneckMaterial = product.components[0].materialId;

  for (const component of product.components) {
    const material = pantone.materials[component.materialId];

    if (!material) {
      return {
        success: false,
        errors: [
          {
            field: "materialId",
            message: `Material "${component.materialId}" is not enabled for this Pantone`,
          },
        ],
      };
    }

    // Available stock is what has been cut (kesilen)
    const availableKg = material.kesilenKg;
    const availableGrams = availableKg * 1000;

    // Effective grams per piece accounting for waste
    // If 10% waste, you need 100g / (1 - 0.1) = 111.11g of raw material to get 100g usable
    // But the formula given says: pieces = availableGrams * (1 - waste) / gramsPerPiece
    // This means gramsPerPiece is the usable amount, and we lose waste% of the kesilen stock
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
    success: true,
    data: {
      pieces: minPieces === Infinity ? 0 : minPieces,
      breakdown,
      bottleneck: bottleneckMaterial,
    },
  };
}

/**
 * Creates a product with validated components
 */
export function createProduct(
  id: string,
  name: string,
  components: ProductComponent[]
): Result<Product> {
  const product: Product = { id, name, components };
  return validateProduct(product);
}
