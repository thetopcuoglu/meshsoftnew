/**
 * Core type definitions for Pantone-based textile stock management.
 * All types are immutable and framework-free.
 */

import type { MaterialId } from "./materials";

// MaterialType is now dynamic, backed by the materials registry
// Backward compatibility: Default materials are "suprem" | "ikiIplik" | "ribana" | "kaskorse"
export type MaterialType = MaterialId;

// Transaction type for stock movements
export type TransactionType = "ALINAN" | "VERILEN" | "GELEN" | "KESILEN";

/**
 * Pantone metadata - identifies a fabric color/code
 */
export interface PantoneMetadata {
  pantoneCode: string;
  name?: string;
  colorHex?: string;
}

/**
 * Per-material stock totals with derived fields
 * - kalan = max(gelen - kesilen, 0)  : remaining stock
 * - acik = max(verilen - gelen, 0)   : outstanding/open orders
 * - ihtiyac = max(alinan - kesilen, 0) : needed stock
 */
export interface MaterialTotals {
  alinanKg: number;   // ordered/requested
  verilenKg: number;  // allocated/given out
  gelenKg: number;    // received/arrived
  kesilenKg: number;  // cut/used
  kalanKg: number;    // remaining (derived)
  acikKg: number;     // open/outstanding (derived)
  ihtiyacKg: number;  // needed (derived)
}

/**
 * Complete Pantone object with metadata and per-material totals
 */
export interface Pantone {
  id: string;
  metadata: PantoneMetadata;
  enabledMaterials: Set<MaterialType>;
  materials: Partial<Record<MaterialType, MaterialTotals>>;
  overallTotals: MaterialTotals; // sum across all enabled materials
}

/**
 * Stock transaction record
 */
export interface Transaction {
  id: string;
  fabricId: string; // references Pantone.id
  materialType: MaterialType;
  type: TransactionType;
  kg: number;
  date: Date;
  isDeleted?: boolean;
  // Optional fields for tracking cuts
  batchId?: string; // Links related transactions (e.g., product cut)
  pieces?: number; // Target pieces for product cuts
  productId?: string; // Product used for cut
  productName?: string; // Product name (denormalized for display)
  note?: string; // User notes
  userId?: string; // Who created this transaction
}

/**
 * Component in a Bill of Materials (BOM)
 */
export interface ProductComponent {
  materialId: MaterialType;
  gramsPerPiece: number; // must be > 0
  wastePct: number;      // 0 <= wastePct < 50
}

/**
 * Product definition with BOM
 */
export interface Product {
  id: string;
  name: string;
  components: ProductComponent[];
}

/**
 * Result of computing pieces for a product
 */
export interface PiecesCalculation {
  pieces: number; // minimum across all components
  breakdown: ComponentBreakdown[];
  bottleneck: MaterialType; // which material limits production
}

/**
 * Per-component breakdown showing how many pieces each material can produce
 */
export interface ComponentBreakdown {
  materialType: MaterialType;
  availableKg: number;
  gramsPerPiece: number;
  wastePct: number;
  effectiveGramsPerPiece: number; // after waste
  pieces: number;
}

/**
 * Validation error for business logic violations
 */
export interface ValidationError {
  field: string;
  message: string;
}

/**
 * Result wrapper for operations that may fail validation
 */
export type Result<T> =
  | { success: true; data: T; warnings?: string[] }
  | { success: false; errors: ValidationError[] };
