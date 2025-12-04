/**
 * LocalStorage implementation of StorageAdapter.
 * Provides persistence across page reloads with proper serialization.
 */

import type { Pantone, Transaction, Product, MaterialType, CutBatch } from '../types';
import type { StorageAdapter } from './storage-adapter';

const KEYS = {
  PANTONES: 'textile-stock:pantones',
  TRANSACTIONS: 'textile-stock:transactions',
  PRODUCTS: 'textile-stock:products',
  CUT_BATCHES: 'textile-stock:cut-batches',
};

/**
 * Serialize Pantone for storage (convert Set to Array)
 */
function serializePantone(p: Pantone): any {
  return {
    ...p,
    enabledMaterials: Array.from(p.enabledMaterials),
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

/**
 * Deserialize Pantone from storage (convert Array back to Set)
 */
function deserializePantone(data: any): Pantone {
  return {
    ...data,
    enabledMaterials: new Set(data.enabledMaterials),
    createdAt: new Date(data.createdAt),
    updatedAt: new Date(data.updatedAt),
  };
}

/**
 * Serialize Transaction for storage
 */
function serializeTransaction(tx: Transaction): any {
  return {
    ...tx,
    date: tx.date.toISOString(),
  };
}

/**
 * Deserialize Transaction from storage
 */
function deserializeTransaction(data: any): Transaction {
  return {
    ...data,
    date: new Date(data.date),
  };
}

/**
 * Serialize Product for storage
 */
function serializeProduct(p: Product): any {
  return {
    ...p,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

/**
 * Deserialize Product from storage
 */
function deserializeProduct(data: any): Product {
  return {
    ...data,
    createdAt: new Date(data.createdAt),
    updatedAt: new Date(data.updatedAt),
  };
}

/**
 * Serialize CutBatch for storage
 */
function serializeCutBatch(batch: CutBatch): any {
  return {
    ...batch,
    createdAt: batch.createdAt.toISOString(),
  };
}

/**
 * Deserialize CutBatch from storage
 */
function deserializeCutBatch(data: any): CutBatch {
  return {
    ...data,
    createdAt: new Date(data.createdAt),
  };
}

export class LocalStorageAdapter implements StorageAdapter {
  private getItem<T>(key: string): T[] {
    if (typeof window === 'undefined') return [];
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error(`Error reading ${key} from localStorage:`, error);
      return [];
    }
  }

  private setItem<T>(key: string, value: T[]): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`Error writing ${key} to localStorage:`, error);
    }
  }

  async savePantone(pantone: Pantone): Promise<void> {
    const pantones = this.getItem<any>(KEYS.PANTONES);
    const index = pantones.findIndex((p: any) => p.id === pantone.id);
    const serialized = serializePantone(pantone);

    if (index >= 0) {
      pantones[index] = serialized;
    } else {
      pantones.push(serialized);
    }

    this.setItem(KEYS.PANTONES, pantones);
  }

  async getPantone(id: string): Promise<Pantone | null> {
    const pantones = this.getItem<any>(KEYS.PANTONES);
    const data = pantones.find((p: any) => p.id === id);
    return data ? deserializePantone(data) : null;
  }

  async listPantones(): Promise<Pantone[]> {
    const pantones = this.getItem<any>(KEYS.PANTONES);
    return pantones.map(deserializePantone);
  }

  async deletePantone(id: string): Promise<void> {
    const pantones = this.getItem<any>(KEYS.PANTONES);
    const filtered = pantones.filter((p: any) => p.id !== id);
    this.setItem(KEYS.PANTONES, filtered);
  }

  async saveTransaction(tx: Transaction): Promise<void> {
    const transactions = this.getItem<any>(KEYS.TRANSACTIONS);
    const index = transactions.findIndex((t: any) => t.id === tx.id);
    const serialized = serializeTransaction(tx);

    if (index >= 0) {
      transactions[index] = serialized;
    } else {
      transactions.push(serialized);
    }

    this.setItem(KEYS.TRANSACTIONS, transactions);
  }

  async getTransaction(id: string): Promise<Transaction | null> {
    const transactions = this.getItem<any>(KEYS.TRANSACTIONS);
    const data = transactions.find((t: any) => t.id === id);
    return data ? deserializeTransaction(data) : null;
  }

  async listTransactions(fabricId?: string, materialType?: MaterialType): Promise<Transaction[]> {
    let transactions = this.getItem<any>(KEYS.TRANSACTIONS);

    if (fabricId) {
      transactions = transactions.filter((t: any) => t.fabricId === fabricId);
    }

    if (materialType) {
      transactions = transactions.filter((t: any) => t.materialType === materialType);
    }

    return transactions.map(deserializeTransaction);
  }

  async updateTransaction(tx: Transaction): Promise<void> {
    await this.saveTransaction(tx);
  }

  async deleteTransaction(id: string): Promise<void> {
    const transactions = this.getItem<any>(KEYS.TRANSACTIONS);
    const filtered = transactions.filter((t: any) => t.id !== id);
    this.setItem(KEYS.TRANSACTIONS, filtered);
  }

  async saveProduct(product: Product): Promise<void> {
    const products = this.getItem<any>(KEYS.PRODUCTS);
    const index = products.findIndex((p: any) => p.id === product.id);
    const serialized = serializeProduct(product);

    if (index >= 0) {
      products[index] = serialized;
    } else {
      products.push(serialized);
    }

    this.setItem(KEYS.PRODUCTS, products);
  }

  async getProduct(id: string): Promise<Product | null> {
    const products = this.getItem<any>(KEYS.PRODUCTS);
    const data = products.find((p: any) => p.id === id);
    return data ? deserializeProduct(data) : null;
  }

  async listProducts(): Promise<Product[]> {
    const products = this.getItem<any>(KEYS.PRODUCTS);
    return products.map(deserializeProduct);
  }

  async deleteProduct(id: string): Promise<void> {
    const products = this.getItem<any>(KEYS.PRODUCTS);
    const filtered = products.filter((p: any) => p.id !== id);
    this.setItem(KEYS.PRODUCTS, filtered);
  }

  // Cut Batch methods
  async saveCutBatch(batch: CutBatch): Promise<void> {
    const batches = this.getItem<any>(KEYS.CUT_BATCHES);
    const index = batches.findIndex((b: any) => b.id === batch.id);
    const serialized = serializeCutBatch(batch);

    if (index >= 0) {
      batches[index] = serialized;
    } else {
      batches.push(serialized);
    }

    this.setItem(KEYS.CUT_BATCHES, batches);
  }

  async getCutBatch(id: string): Promise<CutBatch | null> {
    const batches = this.getItem<any>(KEYS.CUT_BATCHES);
    const data = batches.find((b: any) => b.id === id);
    return data ? deserializeCutBatch(data) : null;
  }

  async listCutBatches(pantoneId?: string): Promise<CutBatch[]> {
    let batches = this.getItem<any>(KEYS.CUT_BATCHES);

    if (pantoneId) {
      batches = batches.filter((b: any) => b.pantoneId === pantoneId);
    }

    return batches.map(deserializeCutBatch);
  }

  async updateCutBatch(batch: CutBatch): Promise<void> {
    await this.saveCutBatch(batch);
  }

  async deleteCutBatch(id: string): Promise<void> {
    const batches = this.getItem<any>(KEYS.CUT_BATCHES);
    const filtered = batches.filter((b: any) => b.id !== id);
    this.setItem(KEYS.CUT_BATCHES, filtered);
  }

  async clear(): Promise<void> {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(KEYS.PANTONES);
    localStorage.removeItem(KEYS.TRANSACTIONS);
    localStorage.removeItem(KEYS.PRODUCTS);
    localStorage.removeItem(KEYS.CUT_BATCHES);
  }
}

// Global singleton instance
export const storage = new LocalStorageAdapter();
