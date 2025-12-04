/**
 * In-memory repository implementation.
 * Uses plain JS objects/arrays, designed to be swappable with a real DB later.
 */

import { Pantone, Transaction, Product, MaterialType } from "./types.js";

/**
 * Repository interface that can be swapped for different implementations
 */
export interface Repository {
  // Pantones
  savePantone(pantone: Pantone): void;
  getPantone(id: string): Pantone | undefined;
  listPantones(): Pantone[];

  // Transactions
  saveTransaction(tx: Transaction): void;
  getTransaction(id: string): Transaction | undefined;
  listTransactions(fabricId?: string, materialType?: MaterialType): Transaction[];
  updateTransactionEntity(tx: Transaction): void;

  // Products
  saveProduct(product: Product): void;
  getProduct(id: string): Product | undefined;
  listProducts(): Product[];

  // Utilities
  clear(): void;
}

/**
 * Simple in-memory repository using Maps
 */
export class MemoryRepository implements Repository {
  private pantones = new Map<string, Pantone>();
  private transactions = new Map<string, Transaction>();
  private products = new Map<string, Product>();

  savePantone(pantone: Pantone): void {
    // Deep clone to avoid mutation
    this.pantones.set(pantone.id, this.clonePantone(pantone));
  }

  getPantone(id: string): Pantone | undefined {
    const p = this.pantones.get(id);
    return p ? this.clonePantone(p) : undefined;
  }

  listPantones(): Pantone[] {
    return Array.from(this.pantones.values()).map((p) => this.clonePantone(p));
  }

  saveTransaction(tx: Transaction): void {
    this.transactions.set(tx.id, { ...tx, date: new Date(tx.date) });
  }

  getTransaction(id: string): Transaction | undefined {
    const tx = this.transactions.get(id);
    return tx ? { ...tx, date: new Date(tx.date) } : undefined;
  }

  listTransactions(fabricId?: string, materialType?: MaterialType): Transaction[] {
    let txs = Array.from(this.transactions.values());

    if (fabricId) {
      txs = txs.filter((tx) => tx.fabricId === fabricId);
    }

    if (materialType) {
      txs = txs.filter((tx) => tx.materialType === materialType);
    }

    // Return copies with cloned dates
    return txs.map((tx) => ({ ...tx, date: new Date(tx.date) }));
  }

  updateTransactionEntity(tx: Transaction): void {
    if (this.transactions.has(tx.id)) {
      this.transactions.set(tx.id, { ...tx, date: new Date(tx.date) });
    }
  }

  saveProduct(product: Product): void {
    this.products.set(product.id, { ...product, components: [...product.components] });
  }

  getProduct(id: string): Product | undefined {
    const p = this.products.get(id);
    return p ? { ...p, components: [...p.components] } : undefined;
  }

  listProducts(): Product[] {
    return Array.from(this.products.values()).map((p) => ({
      ...p,
      components: [...p.components],
    }));
  }

  clear(): void {
    this.pantones.clear();
    this.transactions.clear();
    this.products.clear();
  }

  private clonePantone(p: Pantone): Pantone {
    return {
      ...p,
      metadata: { ...p.metadata },
      enabledMaterials: new Set(p.enabledMaterials),
      materials: { ...p.materials },
      overallTotals: { ...p.overallTotals },
    };
  }
}

/**
 * Global singleton instance (for convenience in demos/tests)
 * In production, you'd inject this via DI
 */
export const repo = new MemoryRepository();
