import { describe, it, expect, beforeEach } from 'vitest';
import { LocalStorageAdapter } from '@/lib/adapters/local-storage-adapter';
import { createPantone } from '@/lib/math-bridge';
import type { Transaction } from '@/lib/types';

describe('LocalStorageAdapter', () => {
  let adapter: LocalStorageAdapter;

  beforeEach(() => {
    adapter = new LocalStorageAdapter();
    adapter.clear();
  });

  describe('Pantone operations', () => {
    it('should save and retrieve pantone', async () => {
      const pantone = createPantone(
        'P001',
        { pantoneCode: '19-4052', name: 'Test Blue' },
        ['suprem']
      );

      await adapter.savePantone(pantone);
      const retrieved = await adapter.getPantone('P001');

      expect(retrieved).toBeDefined();
      expect(retrieved?.id).toBe('P001');
      expect(retrieved?.metadata.pantoneCode).toBe('19-4052');
      expect(retrieved?.enabledMaterials.has('suprem')).toBe(true);
    });

    it('should list all pantones', async () => {
      const p1 = createPantone('P001', { pantoneCode: '123' }, ['suprem']);
      const p2 = createPantone('P002', { pantoneCode: '456' }, ['ribana']);

      await adapter.savePantone(p1);
      await adapter.savePantone(p2);

      const list = await adapter.listPantones();
      expect(list).toHaveLength(2);
    });

    it('should delete pantone', async () => {
      const pantone = createPantone('P001', { pantoneCode: '123' }, ['suprem']);
      await adapter.savePantone(pantone);

      await adapter.deletePantone('P001');
      const retrieved = await adapter.getPantone('P001');

      expect(retrieved).toBeNull();
    });
  });

  describe('Transaction operations', () => {
    it('should save and retrieve transaction', async () => {
      const tx: Transaction = {
        id: 'TX001',
        fabricId: 'P001',
        materialType: 'suprem',
        type: 'ALINAN',
        kg: 100,
        date: new Date(),
      };

      await adapter.saveTransaction(tx);
      const retrieved = await adapter.getTransaction('TX001');

      expect(retrieved).toBeDefined();
      expect(retrieved?.id).toBe('TX001');
      expect(retrieved?.kg).toBe(100);
    });

    it('should filter transactions by fabricId', async () => {
      const tx1: Transaction = {
        id: 'TX001',
        fabricId: 'P001',
        materialType: 'suprem',
        type: 'ALINAN',
        kg: 100,
        date: new Date(),
      };

      const tx2: Transaction = {
        id: 'TX002',
        fabricId: 'P002',
        materialType: 'suprem',
        type: 'ALINAN',
        kg: 50,
        date: new Date(),
      };

      await adapter.saveTransaction(tx1);
      await adapter.saveTransaction(tx2);

      const filtered = await adapter.listTransactions('P001');
      expect(filtered).toHaveLength(1);
      expect(filtered[0].id).toBe('TX001');
    });

    it('should filter transactions by materialType', async () => {
      const tx1: Transaction = {
        id: 'TX001',
        fabricId: 'P001',
        materialType: 'suprem',
        type: 'ALINAN',
        kg: 100,
        date: new Date(),
      };

      const tx2: Transaction = {
        id: 'TX002',
        fabricId: 'P001',
        materialType: 'ribana',
        type: 'ALINAN',
        kg: 50,
        date: new Date(),
      };

      await adapter.saveTransaction(tx1);
      await adapter.saveTransaction(tx2);

      const filtered = await adapter.listTransactions('P001', 'suprem');
      expect(filtered).toHaveLength(1);
      expect(filtered[0].materialType).toBe('suprem');
    });
  });
});
