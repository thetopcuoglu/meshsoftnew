/**
 * Tests for dynamic materials system
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  createMaterial,
  getMaterial,
  getAllMaterials,
  validateMaterialId,
  getDefaultMaterialIds,
  materialsRegistry,
} from './materials.js';
import {
  createPantone,
  enableMaterials,
  recordTransaction,
  recomputePantoneTotals,
} from './math.js';
import { createProduct } from './products.js';
import type { Pantone, Transaction } from './types.js';

describe('Materials Registry', () => {
  describe('Default Materials', () => {
    it('should have 4 default materials seeded', () => {
      const defaults = getDefaultMaterialIds();
      expect(defaults).toEqual(['suprem', 'ikiIplik', 'ribana', 'kaskorse']);
    });

    it('should return all default materials with labels', () => {
      const materials = getAllMaterials();
      expect(materials.length).toBeGreaterThanOrEqual(4);

      const labels = materials.map((m) => m.label);
      expect(labels).toContain('Suprem');
      expect(labels).toContain('İki İplik');
      expect(labels).toContain('Ribana');
      expect(labels).toContain('Kaşkorse');
    });

    it('should get individual materials by id', () => {
      const suprem = getMaterial('suprem');
      expect(suprem).toBeDefined();
      expect(suprem?.label).toBe('Suprem');

      const kaskorse = getMaterial('kaskorse');
      expect(kaskorse).toBeDefined();
      expect(kaskorse?.label).toBe('Kaşkorse');
    });
  });

  describe('Custom Materials', () => {
    it('should create a new custom material', () => {
      const custom = createMaterial('pamuk', 'Pamuklu');
      expect(custom.id).toBe('pamuk');
      expect(custom.label).toBe('Pamuklu');
      expect(custom.createdAt).toBeInstanceOf(Date);
    });

    it('should retrieve custom material after creation', () => {
      createMaterial('ipek', 'İpek');
      const material = getMaterial('ipek');
      expect(material).toBeDefined();
      expect(material?.label).toBe('İpek');
    });

    it('should update existing material on duplicate creation', () => {
      createMaterial('test', 'Test 1');
      createMaterial('test', 'Test 2');

      const material = getMaterial('test');
      expect(material?.label).toBe('Test 2');
    });

    it('should throw error for empty material id', () => {
      expect(() => createMaterial('', 'Empty')).toThrow('Material ID cannot be empty');
    });

    it('should throw error for empty material label', () => {
      expect(() => createMaterial('test', '')).toThrow('Material label cannot be empty');
    });

    it('should trim whitespace from id and label', () => {
      const material = createMaterial('  test  ', '  Test Material  ');
      expect(material.id).toBe('test');
      expect(material.label).toBe('Test Material');
    });
  });

  describe('Material Validation', () => {
    it('should validate existing material ids', () => {
      const result = validateMaterialId('suprem');
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should reject unknown material ids with Turkish error', () => {
      const result = validateMaterialId('unknown');
      expect(result.valid).toBe(false);
      expect(result.error).toBe('Bilinmeyen malzeme: unknown');
    });

    it('should validate custom materials', () => {
      createMaterial('custom', 'Custom');
      const result = validateMaterialId('custom');
      expect(result.valid).toBe(true);
    });
  });

  describe('Pantone Integration', () => {
    it('should enable default materials for pantone', () => {
      const pantone = createPantone('p1', { pantoneCode: 'TEST' });
      const updated = enableMaterials(pantone, ['suprem', 'ikiIplik', 'kaskorse']);

      expect(updated.enabledMaterials.has('suprem')).toBe(true);
      expect(updated.enabledMaterials.has('ikiIplik')).toBe(true);
      expect(updated.enabledMaterials.has('kaskorse')).toBe(true);
      expect(updated.enabledMaterials.has('ribana')).toBe(false);
    });

    it('should throw error when enabling unknown material', () => {
      const pantone = createPantone('p1', { pantoneCode: 'TEST' });

      expect(() => enableMaterials(pantone, ['suprem', 'unknown'])).toThrow(
        /Bilinmeyen malzeme/
      );
    });

    it('should enable custom materials for pantone', () => {
      createMaterial('velvet', 'Kadife');

      const pantone = createPantone('p1', { pantoneCode: 'TEST' });
      const updated = enableMaterials(pantone, ['velvet']);

      expect(updated.enabledMaterials.has('velvet')).toBe(true);
      expect(updated.materials.velvet).toBeDefined();
    });
  });

  describe('Product Validation', () => {
    it('should reject product with unknown material', () => {
      const result = createProduct('p1', 'Product', [
        { materialType: 'unknown', gramsPerPiece: 100, wastePct: 5 },
      ]);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.errors.length).toBeGreaterThan(0);
        expect(result.errors[0].field).toBe('components[0].materialType');
      }
    });

    it('should accept product with default materials', () => {
      const result = createProduct('p1', 'Product', [
        { materialType: 'suprem', gramsPerPiece: 100, wastePct: 5 },
        { materialType: 'kaskorse', gramsPerPiece: 50, wastePct: 3 },
      ]);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.components).toHaveLength(2);
        expect(result.data.components[0].materialType).toBe('suprem');
        expect(result.data.components[1].materialType).toBe('kaskorse');
      }
    });

    it('should accept product with custom materials', () => {
      createMaterial('lycra', 'Likralı');

      const result = createProduct('p1', 'Stretchy', [
        { materialType: 'lycra', gramsPerPiece: 80, wastePct: 2 },
      ]);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.components[0].materialType).toBe('lycra');
      }
    });
  });

  describe('Backward Compatibility', () => {
    it('should work with old 3-material pantones', () => {
      const pantone = createPantone('p1', { pantoneCode: 'OLD' });
      const updated = enableMaterials(pantone, ['suprem', 'ikiIplik', 'ribana']);

      expect(updated.enabledMaterials.size).toBe(3);
      expect(updated.enabledMaterials.has('suprem')).toBe(true);
      expect(updated.enabledMaterials.has('ikiIplik')).toBe(true);
      expect(updated.enabledMaterials.has('ribana')).toBe(true);
    });

    it('should compute totals identically for old pantones', () => {
      // Create pantone with old 3 materials
      let pantone = createPantone('p1', { pantoneCode: 'OLD' });
      pantone = enableMaterials(pantone, ['suprem', 'ikiIplik', 'ribana']);

      const transactions: Transaction[] = [
        {
          id: 't1',
          fabricId: 'p1',
          materialType: 'suprem',
          type: 'GELEN',
          kg: 100,
          date: new Date(),
        },
        {
          id: 't2',
          fabricId: 'p1',
          materialType: 'ikiIplik',
          type: 'GELEN',
          kg: 200,
          date: new Date(),
        },
        {
          id: 't3',
          fabricId: 'p1',
          materialType: 'ribana',
          type: 'GELEN',
          kg: 150,
          date: new Date(),
        },
      ];

      const recomputed = recomputePantoneTotals(pantone, transactions);

      expect(recomputed.materials.suprem?.gelenKg).toBe(100);
      expect(recomputed.materials.ikiIplik?.gelenKg).toBe(200);
      expect(recomputed.materials.ribana?.gelenKg).toBe(150);
      expect(recomputed.overallTotals.gelenKg).toBe(450);
    });
  });
});
