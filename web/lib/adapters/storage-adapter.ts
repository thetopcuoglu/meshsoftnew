/**
 * Storage adapter interface - can be swapped for Firebase, Supabase, etc.
 * This provides a clean separation between UI and data layer.
 */

import type { Pantone, Transaction, Product, MaterialType } from '../types';

export interface StorageAdapter {
  // Pantones
  savePantone(pantone: Pantone): Promise<void>;
  getPantone(id: string): Promise<Pantone | null>;
  listPantones(): Promise<Pantone[]>;
  deletePantone(id: string): Promise<void>;

  // Transactions
  saveTransaction(tx: Transaction): Promise<void>;
  getTransaction(id: string): Promise<Transaction | null>;
  listTransactions(fabricId?: string, materialType?: MaterialType): Promise<Transaction[]>;
  updateTransaction(tx: Transaction): Promise<void>;
  deleteTransaction(id: string): Promise<void>;

  // Products
  saveProduct(product: Product): Promise<void>;
  getProduct(id: string): Promise<Product | null>;
  listProducts(): Promise<Product[]>;
  deleteProduct(id: string): Promise<void>;

  // Utilities
  clear(): Promise<void>;
}

/**
 * Result type for operations that may fail
 */
export type Result<T> =
  | { success: true; data: T }
  | { success: false; error: string };
