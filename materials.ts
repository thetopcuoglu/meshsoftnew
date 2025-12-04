/**
 * Dynamic materials registry system
 * Extends the fixed material types to a dynamic catalog
 */

export type MaterialId = string;

/**
 * Material definition in the registry
 */
export interface Material {
  id: MaterialId;
  label: string; // Display name (e.g., "Suprem", "Kaşkorse")
  createdAt?: Date;
}

/**
 * In-memory materials registry
 * This can be persisted to storage later
 */
class MaterialsRegistry {
  private materials: Map<MaterialId, Material> = new Map();

  constructor() {
    // Seed default materials for backward compatibility
    this.seedDefaults();
  }

  private seedDefaults(): void {
    const defaults: Material[] = [
      { id: "suprem", label: "Suprem" },
      { id: "ikiIplik", label: "İki İplik" },
      { id: "ribana", label: "Ribana" },
      { id: "kaskorse", label: "Kaşkorse" },
    ];

    for (const material of defaults) {
      this.materials.set(material.id, material);
    }
  }

  /**
   * Create a new material or update existing one
   */
  createMaterial(id: MaterialId, label: string): Material {
    if (!id || id.trim().length === 0) {
      throw new Error("Material ID cannot be empty");
    }
    if (!label || label.trim().length === 0) {
      throw new Error("Material label cannot be empty");
    }

    const material: Material = {
      id: id.trim(),
      label: label.trim(),
      createdAt: new Date(),
    };

    this.materials.set(material.id, material);
    return material;
  }

  /**
   * Get a material by ID
   */
  getMaterial(id: MaterialId): Material | undefined {
    return this.materials.get(id);
  }

  /**
   * Check if a material exists
   */
  hasMaterial(id: MaterialId): boolean {
    return this.materials.has(id);
  }

  /**
   * Get all materials
   */
  getAllMaterials(): Material[] {
    return Array.from(this.materials.values());
  }

  /**
   * Get default material IDs (for backward compatibility)
   */
  getDefaultMaterialIds(): MaterialId[] {
    return ["suprem", "ikiIplik", "ribana", "kaskorse"];
  }

  /**
   * Validate that a material ID exists
   */
  validateMaterialId(id: MaterialId): { valid: boolean; error?: string } {
    if (!this.hasMaterial(id)) {
      return {
        valid: false,
        error: `Bilinmeyen malzeme: ${id}`,
      };
    }
    return { valid: true };
  }

  /**
   * Validate that all material IDs in a list exist
   */
  validateMaterialIds(ids: MaterialId[]): { valid: boolean; error?: string } {
    for (const id of ids) {
      const result = this.validateMaterialId(id);
      if (!result.valid) {
        return result;
      }
    }
    return { valid: true };
  }
}

// Singleton instance
export const materialsRegistry = new MaterialsRegistry();

/**
 * Public API: Create or update a material
 */
export function createMaterial(id: MaterialId, label: string): Material {
  return materialsRegistry.createMaterial(id, label);
}

/**
 * Public API: Get a material
 */
export function getMaterial(id: MaterialId): Material | undefined {
  return materialsRegistry.getMaterial(id);
}

/**
 * Public API: Get all materials
 */
export function getAllMaterials(): Material[] {
  return materialsRegistry.getAllMaterials();
}

/**
 * Public API: Validate material ID
 */
export function validateMaterialId(id: MaterialId): { valid: boolean; error?: string } {
  return materialsRegistry.validateMaterialId(id);
}

/**
 * Public API: Get default material IDs
 */
export function getDefaultMaterialIds(): MaterialId[] {
  return materialsRegistry.getDefaultMaterialIds();
}

/**
 * Public API: Alias for enableMaterials from math.ts
 * Note: The actual implementation is in math.ts to avoid circular dependencies
 * This is just a re-export for convenience
 */
export { enableMaterials as enableMaterialsForPantone } from "./math.js";
