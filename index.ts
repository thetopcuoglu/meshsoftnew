/**
 * Textile Stock Math Library
 * Pure TypeScript library for Pantone-based textile stock management
 */

// Core types
export * from "./types.js";

// Math functions
export {
  createPantone,
  enableMaterials,
  recordTransaction,
  updateTransaction,
  softDeleteTransaction,
  recomputePantoneTotals,
  computeDerivedFields,
  createEmptyTotals,
  sumMaterialTotals,
  addTotals,
} from "./math.js";

// Product BOM functions
export {
  createProduct,
  computePiecesForProduct,
  validateProduct,
} from "./products.js";

// Materials registry
export {
  createMaterial,
  getMaterial,
  getAllMaterials,
  validateMaterialId,
  getDefaultMaterialIds,
  enableMaterialsForPantone,
} from "./materials.js";
export type { Material, MaterialId } from "./materials.js";

// Cut batches
export {
  createCutBatch,
  softDeleteCutBatch,
  filterCutBatches,
  sortCutBatches,
  getTotalCutKgByMaterial,
  getCutStatistics,
} from "./cut-batch.js";
export type {
  CutBatch,
  CutBatchMaterial,
  CutBatchFilter,
  CutStatistics,
} from "./cut-batch.js";

// Repository
export type { Repository } from "./repo.memory.js";
export { MemoryRepository, repo } from "./repo.memory.js";
