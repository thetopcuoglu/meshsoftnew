/**
 * Tests for production planning functions (Cut by Product workflow)
 */

import { describe, it, expect } from 'vitest';
import { createPantone, enableMaterials, recordTransaction } from './math.js';
import { maxPiecesFromRemaining, planCutByProduct } from './planner.js';
import type { Pantone, Product, Transaction } from './types.js';

describe('Cut by Product Planning', () => {
  let pantone: Pantone;
  let product: Product;

  // Helper to set up pantone with some stock
  function setupPantone(): Pantone {
    let p = createPantone('P001', { pantoneCode: '19-4052' });
    p = enableMaterials(p, ['suprem', 'ikiIplik', 'ribana']);

    // Add some GELEN to create kalanKg
    const transactions: Transaction[] = [
      {
        id: 'TX001',
        fabricId: 'P001',
        materialType: 'suprem',
        type: 'GELEN',
        kg: 100,
        date: new Date(),
      },
      {
        id: 'TX002',
        fabricId: 'P001',
        materialType: 'ikiIplik',
        type: 'GELEN',
        kg: 80,
        date: new Date(),
      },
      {
        id: 'TX003',
        fabricId: 'P001',
        materialType: 'ribana',
        type: 'GELEN',
        kg: 50,
        date: new Date(),
      },
    ];

    for (const tx of transactions) {
      const result = recordTransaction(p, tx);
      if (result.success) {
        p = result.data;
      }
    }

    return p;
  }

  // Sample product
  function createTestProduct(): Product {
    return {
      id: 'PRD001',
      name: 'Çocuk Takım',
      components: [
        {
          materialType: 'suprem',
          gramsPerPiece: 200,
          wastePct: 10,
        },
        {
          materialType: 'ikiIplik',
          gramsPerPiece: 150,
          wastePct: 5,
        },
        {
          materialType: 'ribana',
          gramsPerPiece: 50,
          wastePct: 8,
        },
      ],
    };
  }

  describe('maxPiecesFromRemaining', () => {
    it('should compute max pieces from kalanKg', () => {
      pantone = setupPantone();
      product = createTestProduct();

      const result = maxPiecesFromRemaining(pantone, product);
      expect(result).not.toHaveProperty('error');

      if ('pieces' in result) {
        // suprem: 100kg = 100,000g * 0.9 / 200 = 450 pieces
        // ikiIplik: 80kg = 80,000g * 0.95 / 150 = 506 pieces
        // ribana: 50kg = 50,000g * 0.92 / 50 = 920 pieces
        // min = 450 (suprem is bottleneck)

        expect(result.pieces).toBe(450);
        expect(result.bottleneck).toBe('suprem');
        expect(result.breakdown).toHaveLength(3);
      }
    });

    it('should return 0 pieces when no stock', () => {
      pantone = createPantone('P002', { pantoneCode: 'TEST' });
      pantone = enableMaterials(pantone, ['suprem', 'ikiIplik', 'ribana']);
      product = createTestProduct();

      const result = maxPiecesFromRemaining(pantone, product);
      expect(result).not.toHaveProperty('error');

      if ('pieces' in result) {
        expect(result.pieces).toBe(0);
      }
    });

    it('should error if product requires non-enabled material', () => {
      pantone = createPantone('P003', { pantoneCode: 'TEST' });
      pantone = enableMaterials(pantone, ['suprem']); // Only suprem

      product = createTestProduct(); // Requires suprem + ikiIplik + ribana

      const result = maxPiecesFromRemaining(pantone, product);
      expect(result).toHaveProperty('error');

      if ('error' in result) {
        expect(result.error).toContain('etkin değil');
      }
    });

    it('should identify correct bottleneck', () => {
      pantone = setupPantone();

      // Product with high ribana usage
      product = {
        id: 'PRD002',
        name: 'Ribana Heavy',
        components: [
          {
            materialType: 'suprem',
            gramsPerPiece: 100,
            wastePct: 0,
          },
          {
            materialType: 'ikiIplik',
            gramsPerPiece: 100,
            wastePct: 0,
          },
          {
            materialType: 'ribana',
            gramsPerPiece: 500, // Very high
            wastePct: 0,
          },
        ],
      };

      const result = maxPiecesFromRemaining(pantone, product);
      expect(result).not.toHaveProperty('error');

      if ('pieces' in result) {
        // ribana: 50kg = 50,000g / 500g = 100 pieces
        // suprem: 100kg = 100,000g / 100g = 1000 pieces
        // ikiIplik: 80kg = 80,000g / 100g = 800 pieces
        // min = 100 (ribana is bottleneck)

        expect(result.bottleneck).toBe('ribana');
      }
    });
  });

  describe('planCutByProduct', () => {
    it('should compute required kg for quantity that fits', () => {
      pantone = setupPantone();
      product = createTestProduct();

      // Request 100 pieces (well within capacity)
      const result = planCutByProduct(pantone, product, 100);
      expect(result).not.toHaveProperty('error');

      if ('perMaterial' in result) {
        expect(result.totalPiecesRequested).toBe(100);
        expect(result.perMaterial).toHaveLength(3);

        // Check suprem
        const suprem = result.perMaterial.find((m) => m.materialType === 'suprem');
        expect(suprem).toBeDefined();
        if (suprem) {
          // 100 pieces * 200g / (1 - 0.1) / 1000 = 22.222 kg
          expect(suprem.requiredKg).toBeCloseTo(22.222, 2);
          expect(suprem.remainingKg).toBe(100);
          expect(suprem.exceeds).toBe(false);
        }

        // Check ikiIplik
        const ikiIplik = result.perMaterial.find((m) => m.materialType === 'ikiIplik');
        if (ikiIplik) {
          // 100 * 150 / 0.95 / 1000 = 15.789 kg
          expect(ikiIplik.requiredKg).toBeCloseTo(15.789, 2);
          expect(ikiIplik.exceeds).toBe(false);
        }

        // Check ribana
        const ribana = result.perMaterial.find((m) => m.materialType === 'ribana');
        if (ribana) {
          // 100 * 50 / 0.92 / 1000 = 5.435 kg
          expect(ribana.requiredKg).toBeCloseTo(5.435, 2);
          expect(ribana.exceeds).toBe(false);
        }
      }
    });

    it('should flag exceeds when quantity exceeds one material', () => {
      pantone = setupPantone();
      product = createTestProduct();

      // Request 500 pieces (exceeds suprem capacity of 450)
      const result = planCutByProduct(pantone, product, 500);
      expect(result).not.toHaveProperty('error');

      if ('perMaterial' in result) {
        const suprem = result.perMaterial.find((m) => m.materialType === 'suprem');
        expect(suprem).toBeDefined();

        if (suprem) {
          // 500 * 200 / 0.9 / 1000 = 111.111 kg required
          // But only 100kg remaining
          expect(suprem.requiredKg).toBeGreaterThan(suprem.remainingKg);
          expect(suprem.exceeds).toBe(true);
        }

        // ikiIplik and ribana should still fit
        const ikiIplik = result.perMaterial.find((m) => m.materialType === 'ikiIplik');
        expect(ikiIplik?.exceeds).toBe(false);

        const ribana = result.perMaterial.find((m) => m.materialType === 'ribana');
        expect(ribana?.exceeds).toBe(false);
      }
    });

    it('should error if product requires non-enabled material', () => {
      pantone = createPantone('P004', { pantoneCode: 'TEST' });
      pantone = enableMaterials(pantone, ['suprem']);

      product = createTestProduct();

      const result = planCutByProduct(pantone, product, 100);
      expect(result).toHaveProperty('error');

      if ('error' in result) {
        expect(result.error).toContain('etkin değil');
      }
    });

    it('should error for zero or negative quantity', () => {
      pantone = setupPantone();
      product = createTestProduct();

      const result1 = planCutByProduct(pantone, product, 0);
      expect(result1).toHaveProperty('error');

      const result2 = planCutByProduct(pantone, product, -10);
      expect(result2).toHaveProperty('error');
    });

    it('should round required kg to 3 decimal places', () => {
      pantone = setupPantone();
      product = createTestProduct();

      const result = planCutByProduct(pantone, product, 7);
      expect(result).not.toHaveProperty('error');

      if ('perMaterial' in result) {
        result.perMaterial.forEach((req) => {
          // Check that kg has at most 3 decimal places
          const str = req.requiredKg.toString();
          const decimalPart = str.split('.')[1];
          if (decimalPart) {
            expect(decimalPart.length).toBeLessThanOrEqual(3);
          }
        });
      }
    });
  });

  describe('Integration: cut and verify remaining stock', () => {
    it('should reduce kalanKg after cut', () => {
      pantone = setupPantone();
      product = createTestProduct();

      // Plan cut for 100 pieces
      const plan = planCutByProduct(pantone, product, 100);
      expect(plan).not.toHaveProperty('error');

      if ('perMaterial' in plan) {
        // Simulate the cut by creating KESILEN transactions
        for (const req of plan.perMaterial) {
          const tx: Transaction = {
            id: `TX_CUT_${req.materialType}`,
            fabricId: pantone.id,
            materialType: req.materialType,
            type: 'KESILEN',
            kg: req.requiredKg,
            date: new Date(),
          };

          const result = recordTransaction(pantone, tx);
          if (result.success) {
            pantone = result.data;
          }
        }

        // Verify kalanKg decreased
        const supremAfter = pantone.materials.suprem!;
        const ikiIplikAfter = pantone.materials.ikiIplik!;
        const ribanaAfter = pantone.materials.ribana!;

        // suprem: 100kg - 22.222kg ≈ 77.778kg
        expect(supremAfter.kalanKg).toBeCloseTo(77.778, 2);

        // ikiIplik: 80kg - 15.789kg ≈ 64.211kg
        expect(ikiIplikAfter.kalanKg).toBeCloseTo(64.211, 2);

        // ribana: 50kg - 5.435kg ≈ 44.565kg
        expect(ribanaAfter.kalanKg).toBeCloseTo(44.565, 2);
      }
    });
  });
});
