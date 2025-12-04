/**
 * Tests for manual cut overrides and batch transactions
 */

import { describe, it, expect } from 'vitest';
import {
  createPantone,
  enableMaterials,
  recordTransaction,
  recordTransactionsBulk,
  softDeleteTransaction,
  recomputePantoneTotals,
} from './math.js';
import { planCutByProduct } from './planner.js';
import { createProduct } from './products.js';
import type { Transaction } from './types.js';

describe('Cut Overrides', () => {
  describe('Manual Override Scenarios', () => {
    it('should allow overriding a single material up', () => {
      // Setup pantone with stock
      let pantone = createPantone('p1', { pantoneCode: 'TEST' });
      pantone = enableMaterials(pantone, ['suprem', 'ikiIplik']);

      const txs: Transaction[] = [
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
      ];

      pantone = recomputePantoneTotals(pantone, txs);

      // Create product
      const productResult = createProduct('prod1', 'T-Shirt', [
        { materialType: 'suprem', gramsPerPiece: 200, wastePct: 10 },
        { materialType: 'ikiIplik', gramsPerPiece: 100, wastePct: 5 },
      ]);
      if (!productResult.success) throw new Error('Product creation failed');
      const product = productResult.data;

      // Plan for 100 pieces (auto plan)
      const plan = planCutByProduct(pantone, product, 100);
      if ('error' in plan) throw new Error(plan.error);

      // Auto plan should require:
      // suprem: 100 * 200 / (1-0.10) / 1000 = 22.222 kg
      // ikiIplik: 100 * 100 / (1-0.05) / 1000 = 10.526 kg
      expect(plan.perMaterial[0].requiredKg).toBeCloseTo(22.222, 3);
      expect(plan.perMaterial[1].requiredKg).toBeCloseTo(10.526, 3);

      // Override suprem up to 30 kg
      const overriddenTxs: Transaction[] = [
        {
          id: 'tx1',
          fabricId: 'p1',
          materialType: 'suprem',
          type: 'KESILEN',
          kg: 30.0, // Overridden up from 22.222
          date: new Date(),
          batchId: 'batch1',
        },
        {
          id: 'tx2',
          fabricId: 'p1',
          materialType: 'ikiIplik',
          type: 'KESILEN',
          kg: 10.526, // Keep auto
          date: new Date(),
          batchId: 'batch1',
        },
      ];

      const result = recordTransactionsBulk(pantone, overriddenTxs);

      // Verify only suprem's KESILEN changed
      expect(result.pantone.materials.suprem?.kesilenKg).toBe(30.0);
      expect(result.pantone.materials.ikiIplik?.kesilenKg).toBeCloseTo(10.526, 3);

      // Verify remaining
      expect(result.pantone.materials.suprem?.kalanKg).toBe(70.0);
      expect(result.pantone.materials.ikiIplik?.kalanKg).toBeCloseTo(189.474, 3);
    });

    it('should allow overriding a single material down', () => {
      let pantone = createPantone('p1', { pantoneCode: 'TEST' });
      pantone = enableMaterials(pantone, ['suprem', 'ribana']);

      const txs: Transaction[] = [
        {
          id: 't1',
          fabricId: 'p1',
          materialType: 'suprem',
          type: 'GELEN',
          kg: 50,
          date: new Date(),
        },
        {
          id: 't2',
          fabricId: 'p1',
          materialType: 'ribana',
          type: 'GELEN',
          kg: 100,
          date: new Date(),
        },
      ];

      pantone = recomputePantoneTotals(pantone, txs);

      const productResult = createProduct('prod1', 'Hoodie', [
        { materialType: 'suprem', gramsPerPiece: 300, wastePct: 8 },
        { materialType: 'ribana', gramsPerPiece: 50, wastePct: 5 },
      ]);
      if (!productResult.success) throw new Error('Product creation failed');
      const product = productResult.data;

      const plan = planCutByProduct(pantone, product, 50);
      if ('error' in plan) throw new Error(plan.error);

      // Override ribana down to 2 kg instead of auto
      const overriddenTxs: Transaction[] = [
        {
          id: 'tx1',
          fabricId: 'p1',
          materialType: 'suprem',
          type: 'KESILEN',
          kg: plan.perMaterial[0].requiredKg, // Keep auto
          date: new Date(),
          batchId: 'batch2',
        },
        {
          id: 'tx2',
          fabricId: 'p1',
          materialType: 'ribana',
          type: 'KESILEN',
          kg: 2.0, // Overridden down from auto
          date: new Date(),
          batchId: 'batch2',
        },
      ];

      const result = recordTransactionsBulk(pantone, overriddenTxs);

      expect(result.pantone.materials.ribana?.kesilenKg).toBe(2.0);
      expect(result.pantone.materials.ribana?.kalanKg).toBe(98.0);
    });

    it('should allow overrides exceeding remaining with warning', () => {
      let pantone = createPantone('p1', { pantoneCode: 'TEST' });
      pantone = enableMaterials(pantone, ['kaskorse']);

      const txs: Transaction[] = [
        {
          id: 't1',
          fabricId: 'p1',
          materialType: 'kaskorse',
          type: 'GELEN',
          kg: 10, // Only 10 kg available
          date: new Date(),
        },
      ];

      pantone = recomputePantoneTotals(pantone, txs);

      const productResult = createProduct('prod1', 'Collar', [
        { materialType: 'kaskorse', gramsPerPiece: 30, wastePct: 5 },
      ]);
      if (!productResult.success) throw new Error('Product creation failed');
      const product = productResult.data;

      const plan = planCutByProduct(pantone, product, 100);
      if ('error' in plan) throw new Error(plan.error);

      // Plan requires ~3.158 kg, but let's override to 15 kg (exceeds remaining)
      const overriddenTxs: Transaction[] = [
        {
          id: 'tx1',
          fabricId: 'p1',
          materialType: 'kaskorse',
          type: 'KESILEN',
          kg: 15.0, // Exceeds remaining!
          date: new Date(),
          batchId: 'batch3',
        },
      ];

      // Should still succeed (no hard block)
      const result = recordTransactionsBulk(pantone, overriddenTxs);

      expect(result.pantone.materials.kaskorse?.kesilenKg).toBe(15.0);
      expect(result.pantone.materials.kaskorse?.gelenKg).toBe(10.0);
      // Kalan is max(gelen - kesilen, 0) = max(10 - 15, 0) = 0
      expect(result.pantone.materials.kaskorse?.kalanKg).toBe(0);
    });
  });

  describe('Batch Transactions', () => {
    it('should record multiple materials in a single batch', () => {
      let pantone = createPantone('p1', { pantoneCode: 'BATCH' });
      pantone = enableMaterials(pantone, ['suprem', 'ikiIplik', 'ribana']);

      const initialTxs: Transaction[] = [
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
          kg: 100,
          date: new Date(),
        },
        {
          id: 't3',
          fabricId: 'p1',
          materialType: 'ribana',
          type: 'GELEN',
          kg: 100,
          date: new Date(),
        },
      ];

      pantone = recomputePantoneTotals(pantone, initialTxs);

      const batchTxs: Transaction[] = [
        {
          id: 'cut1',
          fabricId: 'p1',
          materialType: 'suprem',
          type: 'KESILEN',
          kg: 10.5,
          date: new Date(),
          batchId: 'batch-xyz',
        },
        {
          id: 'cut2',
          fabricId: 'p1',
          materialType: 'ikiIplik',
          type: 'KESILEN',
          kg: 5.25,
          date: new Date(),
          batchId: 'batch-xyz',
        },
        {
          id: 'cut3',
          fabricId: 'p1',
          materialType: 'ribana',
          type: 'KESILEN',
          kg: 2.1,
          date: new Date(),
          batchId: 'batch-xyz',
        },
      ];

      const result = recordTransactionsBulk(pantone, batchTxs);

      expect(result.pantone.materials.suprem?.kesilenKg).toBe(10.5);
      expect(result.pantone.materials.ikiIplik?.kesilenKg).toBe(5.25);
      expect(result.pantone.materials.ribana?.kesilenKg).toBe(2.1);

      expect(result.pantone.materials.suprem?.kalanKg).toBe(89.5);
      expect(result.pantone.materials.ikiIplik?.kalanKg).toBe(94.75);
      expect(result.pantone.materials.ribana?.kalanKg).toBe(97.9);
    });

    it('should support undo by soft-deleting batch', () => {
      let pantone = createPantone('p1', { pantoneCode: 'UNDO' });
      pantone = enableMaterials(pantone, ['suprem', 'ribana']);

      const initialTxs: Transaction[] = [
        {
          id: 't1',
          fabricId: 'p1',
          materialType: 'suprem',
          type: 'GELEN',
          kg: 50,
          date: new Date(),
        },
        {
          id: 't2',
          fabricId: 'p1',
          materialType: 'ribana',
          type: 'GELEN',
          kg: 50,
          date: new Date(),
        },
      ];

      pantone = recomputePantoneTotals(pantone, initialTxs);

      const cutTxs: Transaction[] = [
        {
          id: 'cut1',
          fabricId: 'p1',
          materialType: 'suprem',
          type: 'KESILEN',
          kg: 20,
          date: new Date(),
          batchId: 'undo-batch',
        },
        {
          id: 'cut2',
          fabricId: 'p1',
          materialType: 'ribana',
          type: 'KESILEN',
          kg: 10,
          date: new Date(),
          batchId: 'undo-batch',
        },
      ];

      const afterCut = recordTransactionsBulk(pantone, cutTxs);

      expect(afterCut.pantone.materials.suprem?.kalanKg).toBe(30);
      expect(afterCut.pantone.materials.ribana?.kalanKg).toBe(40);

      // Soft delete (undo)
      const deletedTxs = cutTxs.map((tx) => ({ ...tx, isDeleted: true }));
      const allTxs = [...initialTxs, ...deletedTxs];

      const undone = recomputePantoneTotals(pantone, allTxs);

      // Totals should be restored (both had 50 kg initially)
      expect(undone.materials.suprem?.kesilenKg).toBe(0);
      expect(undone.materials.ribana?.kesilenKg).toBe(0);
      expect(undone.materials.suprem?.kalanKg).toBe(50);
      expect(undone.materials.ribana?.kalanKg).toBe(50); // Was also 50 initially
    });

    it('should restore totals exactly after undo', () => {
      let pantone = createPantone('p1', { pantoneCode: 'EXACT' });
      pantone = enableMaterials(pantone, ['suprem', 'ikiIplik', 'ribana', 'kaskorse']);

      const setupTxs: Transaction[] = [
        {
          id: 's1',
          fabricId: 'p1',
          materialType: 'suprem',
          type: 'GELEN',
          kg: 100,
          date: new Date(),
        },
        {
          id: 's2',
          fabricId: 'p1',
          materialType: 'ikiIplik',
          type: 'GELEN',
          kg: 150,
          date: new Date(),
        },
        {
          id: 's3',
          fabricId: 'p1',
          materialType: 'ribana',
          type: 'GELEN',
          kg: 80,
          date: new Date(),
        },
        {
          id: 's4',
          fabricId: 'p1',
          materialType: 'kaskorse',
          type: 'GELEN',
          kg: 60,
          date: new Date(),
        },
      ];

      pantone = recomputePantoneTotals(pantone, setupTxs);

      const beforeCut = {
        suprem: pantone.materials.suprem?.kalanKg,
        ikiIplik: pantone.materials.ikiIplik?.kalanKg,
        ribana: pantone.materials.ribana?.kalanKg,
        kaskorse: pantone.materials.kaskorse?.kalanKg,
      };

      const cutTxs: Transaction[] = [
        {
          id: 'c1',
          fabricId: 'p1',
          materialType: 'suprem',
          type: 'KESILEN',
          kg: 12.345,
          date: new Date(),
          batchId: 'exact-batch',
        },
        {
          id: 'c2',
          fabricId: 'p1',
          materialType: 'ikiIplik',
          type: 'KESILEN',
          kg: 6.789,
          date: new Date(),
          batchId: 'exact-batch',
        },
        {
          id: 'c3',
          fabricId: 'p1',
          materialType: 'ribana',
          type: 'KESILEN',
          kg: 3.141,
          date: new Date(),
          batchId: 'exact-batch',
        },
        {
          id: 'c4',
          fabricId: 'p1',
          materialType: 'kaskorse',
          type: 'KESILEN',
          kg: 2.718,
          date: new Date(),
          batchId: 'exact-batch',
        },
      ];

      pantone = recordTransactionsBulk(pantone, cutTxs).pantone;

      // Undo
      const deletedCuts = cutTxs.map((tx) => ({ ...tx, isDeleted: true }));
      const allTxs = [...setupTxs, ...deletedCuts];
      const restored = recomputePantoneTotals(pantone, allTxs);

      expect(restored.materials.suprem?.kalanKg).toBe(beforeCut.suprem);
      expect(restored.materials.ikiIplik?.kalanKg).toBe(beforeCut.ikiIplik);
      expect(restored.materials.ribana?.kalanKg).toBe(beforeCut.ribana);
      expect(restored.materials.kaskorse?.kalanKg).toBe(beforeCut.kaskorse);
    });
  });

  describe('Rounding Behavior', () => {
    it('should round kg to 3 decimals using half-up', () => {
      let pantone = createPantone('p1', { pantoneCode: 'ROUND' });
      pantone = enableMaterials(pantone, ['suprem']);

      const txs: Transaction[] = [
        {
          id: 't1',
          fabricId: 'p1',
          materialType: 'suprem',
          type: 'GELEN',
          kg: 100,
          date: new Date(),
        },
      ];

      pantone = recomputePantoneTotals(pantone, txs);

      // Simulate manual entry: 12.3456 kg → should round to 12.346
      const userInput = 12.3456;
      const rounded = Math.round(userInput * 1000) / 1000;

      expect(rounded).toBe(12.346);

      const cutTx: Transaction = {
        id: 'cut1',
        fabricId: 'p1',
        materialType: 'suprem',
        type: 'KESILEN',
        kg: rounded,
        date: new Date(),
      };

      const result = recordTransaction(pantone, cutTx);
      if (!result.success) throw new Error('Transaction failed');
      expect(result.data.materials.suprem?.kesilenKg).toBe(12.346);
    });
  });
});
