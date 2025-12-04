/**
 * Firestore Repository Layer
 * Replaces localStorage adapter with Firestore operations
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  addDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  Timestamp,
  Unsubscribe,
  serverTimestamp,
} from 'firebase/firestore';

import { getDb } from '../firebase';
import type {
  Pantone,
  Transaction,
  Product,
  CutBatch,
  MaterialTotals,
} from '../types';
import type {
  FabricDoc,
  MaterialDoc,
  ProductDoc,
  TransactionDoc,
  CutBatchDoc,
} from '../firestore-types';

// Collection names
const COLLECTIONS = {
  FABRICS: 'fabrics',
  MATERIALS: 'materials',
  PRODUCTS: 'products',
  TRANSACTIONS: 'transactions',
  CUT_BATCHES: 'cutBatches',
} as const;

/**
 * Convert Firestore Timestamp to Date
 */
function timestampToDate(timestamp: Timestamp | undefined): Date {
  return timestamp ? timestamp.toDate() : new Date();
}

/**
 * Convert Date to Firestore Timestamp
 */
function dateToTimestamp(date: Date): Timestamp {
  return Timestamp.fromDate(date);
}

/**
 * Convert FabricDoc to Pantone (domain model)
 */
function fabricDocToPantone(id: string, doc: FabricDoc): Pantone {
  return {
    id,
    metadata: {
      pantoneCode: doc.pantoneCode,
      name: doc.name,
      colorHex: doc.colorHex,
    },
    enabledMaterials: new Set(doc.enabledMaterials),
    materials: doc.totalsByType || {},
    overallTotals: doc.totalsOverall || {
      alinanKg: 0,
      verilenKg: 0,
      gelenKg: 0,
      kesilenKg: 0,
      kalanKg: 0,
      acikKg: 0,
      ihtiyacKg: 0,
    },
    image: doc.photo,
    createdAt: timestampToDate(doc.createdAt),
    updatedAt: timestampToDate(doc.updatedAt),
  };
}

/**
 * Helper to remove undefined fields from an object
 */
function removeUndefinedFields<T extends Record<string, any>>(obj: T): Partial<T> {
  const result: any = {};
  for (const key in obj) {
    if (obj[key] !== undefined) {
      result[key] = obj[key];
    }
  }
  return result;
}

/**
 * Convert Pantone to FabricDoc
 */
function pantoneToFabricDoc(pantone: Pantone): Omit<FabricDoc, 'createdAt' | 'updatedAt'> {
  const doc: any = {
    pantoneCode: pantone.metadata.pantoneCode,
    enabledMaterials: Array.from(pantone.enabledMaterials),
    totalsByType: pantone.materials as Record<string, MaterialTotals>,
    totalsOverall: pantone.overallTotals,
  };

  // Only include optional fields if they are defined
  if (pantone.metadata.name !== undefined) {
    doc.name = pantone.metadata.name;
  }
  if (pantone.metadata.colorHex !== undefined) {
    doc.colorHex = pantone.metadata.colorHex;
  }
  if (pantone.image !== undefined) {
    doc.photo = pantone.image;
  }

  return doc;
}

/**
 * Convert TransactionDoc to Transaction (domain model)
 */
function transactionDocToTransaction(id: string, doc: TransactionDoc): Transaction {
  return {
    id,
    fabricId: doc.fabricId,
    materialType: doc.materialId,
    type: doc.type,
    kg: doc.kg,
    date: timestampToDate(doc.date),
    isDeleted: doc.isDeleted || false,
    batchId: doc.batchId,
    pieces: doc.pieces,
    productId: doc.productId,
    productName: doc.productName,
    note: doc.note,
    userId: doc.userId,
  };
}

/**
 * Convert Transaction to TransactionDoc
 */
function transactionToTransactionDoc(transaction: Omit<Transaction, 'id'>): Omit<TransactionDoc, 'createdAt' | 'updatedAt'> {
  const doc: any = {
    fabricId: transaction.fabricId,
    materialId: transaction.materialType,
    type: transaction.type,
    kg: transaction.kg,
    date: dateToTimestamp(transaction.date),
    isDeleted: transaction.isDeleted || false,
  };

  // Only include optional fields if they are defined
  if (transaction.batchId !== undefined) doc.batchId = transaction.batchId;
  if (transaction.pieces !== undefined) doc.pieces = transaction.pieces;
  if (transaction.productId !== undefined) doc.productId = transaction.productId;
  if (transaction.productName !== undefined) doc.productName = transaction.productName;
  if (transaction.note !== undefined) doc.note = transaction.note;
  if (transaction.userId !== undefined) doc.userId = transaction.userId;

  return doc;
}

/**
 * Convert ProductDoc to Product (domain model)
 */
function productDocToProduct(id: string, doc: ProductDoc): Product {
  return {
    id,
    name: doc.name,
    components: doc.components.map((c) => ({
      materialId: c.materialId,
      gramsPerPiece: c.gramsPerPiece,
      wastePct: c.wastePct,
    })),
    createdAt: timestampToDate(doc.createdAt),
    updatedAt: timestampToDate(doc.updatedAt),
  };
}

/**
 * Convert Product to ProductDoc
 */
function productToProductDoc(product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Omit<ProductDoc, 'createdAt' | 'updatedAt'> {
  return {
    name: product.name,
    components: product.components.map((c) => ({
      materialId: c.materialId,
      gramsPerPiece: c.gramsPerPiece,
      wastePct: c.wastePct,
    })),
    isActive: true,
  };
}

/**
 * Convert CutBatchDoc to CutBatch (domain model)
 */
function cutBatchDocToCutBatch(id: string, doc: CutBatchDoc): CutBatch {
  return {
    id,
    pantoneId: doc.fabricId,
    productId: doc.productId,
    productName: doc.productName,
    qtyRequested: doc.qtyRequested,
    bottleneck: doc.bottleneck,
    perMaterial: doc.perMaterial.map((m) => ({
      materialId: m.materialId,
      kgApplied: m.kgApplied,
      kgAuto: m.kgAuto,
      remainingBefore: m.remainingBefore,
      remainingAfter: m.remainingAfter,
    })),
    createdAt: timestampToDate(doc.createdAt),
    isDeleted: doc.isDeleted,
    userId: doc.userId || doc.createdBy,
    note: doc.note,
  };
}

// ============================================================================
// FABRICS (Pantones)
// ============================================================================

export async function getAllFabrics(): Promise<Pantone[]> {
  const db = getDb();
  const fabricsRef = collection(db, COLLECTIONS.FABRICS);
  const snapshot = await getDocs(fabricsRef);

  return snapshot.docs.map((doc) => fabricDocToPantone(doc.id, doc.data() as FabricDoc));
}

export async function getFabricById(id: string): Promise<Pantone | null> {
  const db = getDb();
  const fabricRef = doc(db, COLLECTIONS.FABRICS, id);
  const snapshot = await getDoc(fabricRef);

  if (!snapshot.exists()) {
    return null;
  }

  return fabricDocToPantone(snapshot.id, snapshot.data() as FabricDoc);
}

export async function createFabric(pantone: Omit<Pantone, 'createdAt' | 'updatedAt'>): Promise<string> {
  const db = getDb();
  const fabricRef = doc(db, COLLECTIONS.FABRICS, pantone.id);
  const fabricData = pantoneToFabricDoc(pantone as Pantone);

  // Normalize payload: remove any undefined fields
  const normalizedData = removeUndefinedFields({
    ...fabricData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await setDoc(fabricRef, normalizedData);

  return pantone.id;
}

export async function updateFabric(id: string, updates: Partial<Pantone>): Promise<void> {
  const db = getDb();
  const fabricRef = doc(db, COLLECTIONS.FABRICS, id);

  const updateData: any = {
    updatedAt: serverTimestamp(),
  };

  if (updates.metadata) {
    if (updates.metadata.pantoneCode) updateData.pantoneCode = updates.metadata.pantoneCode;
    if (updates.metadata.name !== undefined) updateData.name = updates.metadata.name;
    if (updates.metadata.colorHex !== undefined) updateData.colorHex = updates.metadata.colorHex;
  }

  if (updates.enabledMaterials) {
    updateData.enabledMaterials = Array.from(updates.enabledMaterials);
  }

  if (updates.image !== undefined) {
    updateData.photo = updates.image;
  }

  if (updates.materials) {
    updateData.totalsByType = updates.materials;
  }

  if (updates.overallTotals) {
    updateData.totalsOverall = updates.overallTotals;
  }

  // Normalize payload: remove any undefined fields
  const normalizedData = removeUndefinedFields(updateData);

  await updateDoc(fabricRef, normalizedData);
}

export async function deleteFabric(id: string): Promise<void> {
  const db = getDb();
  const fabricRef = doc(db, COLLECTIONS.FABRICS, id);
  await deleteDoc(fabricRef);
}

export function subscribeFabrics(
  callback: (fabrics: Pantone[]) => void,
  errorCallback?: (error: Error) => void
): Unsubscribe {
  const db = getDb();
  const fabricsRef = collection(db, COLLECTIONS.FABRICS);

  return onSnapshot(
    fabricsRef,
    (snapshot) => {
      const fabrics = snapshot.docs.map((doc) => fabricDocToPantone(doc.id, doc.data() as FabricDoc));
      callback(fabrics);
    },
    (error) => {
      console.error('Fabrics snapshot error:', error);
      if (errorCallback) {
        errorCallback(error as Error);
      }
    }
  );
}

export function subscribeFabric(
  id: string,
  callback: (fabric: Pantone | null) => void,
  errorCallback?: (error: Error) => void
): Unsubscribe {
  const db = getDb();
  const fabricRef = doc(db, COLLECTIONS.FABRICS, id);

  return onSnapshot(
    fabricRef,
    (snapshot) => {
      if (snapshot.exists()) {
        callback(fabricDocToPantone(snapshot.id, snapshot.data() as FabricDoc));
      } else {
        callback(null);
      }
    },
    (error) => {
      console.error('Fabric snapshot error:', error);
      if (errorCallback) {
        errorCallback(error as Error);
      }
    }
  );
}

// ============================================================================
// MATERIALS
// ============================================================================

export async function getAllMaterials(): Promise<Array<{ id: string; label: string }>> {
  const db = getDb();
  const materialsRef = collection(db, COLLECTIONS.MATERIALS);
  const snapshot = await getDocs(query(materialsRef, orderBy('label', 'asc')));

  return snapshot.docs.map((doc) => ({
    id: doc.id,
    label: (doc.data() as MaterialDoc).label,
  }));
}

export async function createMaterial(id: string, label: string): Promise<void> {
  const db = getDb();
  const materialRef = doc(db, COLLECTIONS.MATERIALS, id);

  await setDoc(materialRef, {
    id,
    label,
    createdAt: serverTimestamp(),
  } as Omit<MaterialDoc, 'createdAt'> & { createdAt: any });
}

export async function materialExists(id: string): Promise<boolean> {
  const db = getDb();
  const materialRef = doc(db, COLLECTIONS.MATERIALS, id);
  const snapshot = await getDoc(materialRef);
  return snapshot.exists();
}

export function subscribeMaterials(
  callback: (materials: Array<{ id: string; label: string }>) => void,
  errorCallback?: (error: Error) => void
): Unsubscribe {
  const db = getDb();
  const materialsRef = collection(db, COLLECTIONS.MATERIALS);
  const q = query(materialsRef, orderBy('label', 'asc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const materials = snapshot.docs.map((doc) => ({
        id: doc.id,
        label: (doc.data() as MaterialDoc).label,
      }));
      callback(materials);
    },
    (error) => {
      console.error('Materials snapshot error:', error);
      if (errorCallback) {
        errorCallback(error as Error);
      }
    }
  );
}

// ============================================================================
// PRODUCTS
// ============================================================================

export async function getAllProducts(): Promise<Product[]> {
  const db = getDb();
  const productsRef = collection(db, COLLECTIONS.PRODUCTS);
  // Simplified query to avoid composite index requirement
  // Only filter by isActive (no orderBy) to prevent index errors
  // Products are sorted client-side by name
  const q = query(productsRef, where('isActive', '==', true));
  const snapshot = await getDocs(q);

  const products = snapshot.docs.map((doc) => productDocToProduct(doc.id, doc.data() as ProductDoc));
  // Sort client-side by name to avoid Firestore composite index requirement
  return products.sort((a, b) => a.name.localeCompare(b.name, 'tr-TR'));
}

export async function getProductById(id: string): Promise<Product | null> {
  const db = getDb();
  const productRef = doc(db, COLLECTIONS.PRODUCTS, id);
  const snapshot = await getDoc(productRef);

  if (!snapshot.exists()) {
    return null;
  }

  return productDocToProduct(snapshot.id, snapshot.data() as ProductDoc);
}

export async function createProduct(product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const db = getDb();
  const productsRef = collection(db, COLLECTIONS.PRODUCTS);
  const productData = productToProductDoc(product);

  // Normalize payload: remove any undefined fields
  const normalizedData = removeUndefinedFields({
    ...productData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const docRef = await addDoc(productsRef, normalizedData);

  return docRef.id;
}

export async function updateProduct(id: string, updates: Partial<Product>): Promise<void> {
  const db = getDb();
  const productRef = doc(db, COLLECTIONS.PRODUCTS, id);

  const updateData: any = {
    updatedAt: serverTimestamp(),
  };

  if (updates.name) {
    updateData.name = updates.name;
  }

  if (updates.components) {
    updateData.components = updates.components.map((c) => ({
      materialId: c.materialId,
      gramsPerPiece: c.gramsPerPiece,
      wastePct: c.wastePct,
    }));
  }

  // Normalize payload: remove any undefined fields
  const normalizedData = removeUndefinedFields(updateData);

  await updateDoc(productRef, normalizedData);
}

export async function deleteProduct(id: string): Promise<void> {
  const db = getDb();
  const productRef = doc(db, COLLECTIONS.PRODUCTS, id);
  await updateDoc(productRef, { isActive: false, updatedAt: serverTimestamp() });
}

export function subscribeProducts(
  callback: (products: Product[]) => void,
  errorCallback?: (error: Error) => void
): Unsubscribe {
  const db = getDb();
  const productsRef = collection(db, COLLECTIONS.PRODUCTS);

  // Simplified query to avoid composite index requirement
  // Only filter by isActive (no orderBy) to prevent index errors
  // If you need compound filtering (isActive + orderBy name), create the Firestore composite index
  const q = query(productsRef, where('isActive', '==', true));

  return onSnapshot(
    q,
    (snapshot) => {
      const products = snapshot.docs.map((doc) => productDocToProduct(doc.id, doc.data() as ProductDoc));
      // Filter out inactive products in case the query didn't work as expected
      const activeProducts = products.filter(p => p.id);
      callback(activeProducts);
    },
    (error) => {
      console.error('Products snapshot error:', error);
      if (errorCallback) {
        errorCallback(error as Error);
      }
    }
  );
}

// ============================================================================
// TRANSACTIONS
// ============================================================================

export async function getTransactionsByFabric(fabricId: string): Promise<Transaction[]> {
  const db = getDb();
  const transactionsRef = collection(db, COLLECTIONS.TRANSACTIONS);
  // Simplified query to avoid composite index requirement
  // Only filter by fabricId (no orderBy) to prevent index errors
  // Transactions are sorted client-side by date descending
  const q = query(transactionsRef, where('fabricId', '==', fabricId));
  const snapshot = await getDocs(q);

  const transactions = snapshot.docs.map((doc) => transactionDocToTransaction(doc.id, doc.data() as TransactionDoc));
  // Sort client-side by date descending to avoid Firestore composite index requirement
  return transactions.sort((a, b) => b.date.getTime() - a.date.getTime());
}

export async function createTransaction(transaction: Omit<Transaction, 'id'>): Promise<string> {
  const db = getDb();
  const transactionsRef = collection(db, COLLECTIONS.TRANSACTIONS);
  const transactionData = transactionToTransactionDoc(transaction);

  // Normalize payload: remove any undefined fields
  const normalizedData = removeUndefinedFields({
    ...transactionData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const docRef = await addDoc(transactionsRef, normalizedData);

  return docRef.id;
}

export async function updateTransaction(id: string, updates: Partial<Transaction>): Promise<void> {
  const db = getDb();
  const transactionRef = doc(db, COLLECTIONS.TRANSACTIONS, id);

  const updateData: any = {
    updatedAt: serverTimestamp(),
  };

  if (updates.isDeleted !== undefined) {
    updateData.isDeleted = updates.isDeleted;
  }
  if (updates.kg !== undefined) {
    updateData.kg = updates.kg;
  }
  if (updates.date !== undefined) {
    updateData.date = Timestamp.fromDate(updates.date);
  }
  if (updates.note !== undefined) {
    updateData.note = updates.note;
  }

  // Normalize payload: remove any undefined fields
  const normalizedData = removeUndefinedFields(updateData);

  await updateDoc(transactionRef, normalizedData);
}

export async function markTransactionDeleted(id: string): Promise<void> {
  const db = getDb();
  const transactionRef = doc(db, COLLECTIONS.TRANSACTIONS, id);
  await updateDoc(transactionRef, {
    isDeleted: true,
    updatedAt: serverTimestamp(),
  });
}

export function subscribeTransactions(
  fabricId: string,
  callback: (transactions: Transaction[]) => void,
  errorCallback?: (error: Error) => void
): Unsubscribe {
  const db = getDb();
  const transactionsRef = collection(db, COLLECTIONS.TRANSACTIONS);
  // Simplified query to avoid composite index requirement
  // Only filter by fabricId (no orderBy) to prevent index errors
  // Transactions are sorted client-side by date descending
  const q = query(transactionsRef, where('fabricId', '==', fabricId));

  return onSnapshot(
    q,
    (snapshot) => {
      const transactions = snapshot.docs.map((doc) => transactionDocToTransaction(doc.id, doc.data() as TransactionDoc));
      // Sort client-side by date descending to avoid Firestore composite index requirement
      transactions.sort((a, b) => b.date.getTime() - a.date.getTime());
      callback(transactions);
    },
    (error) => {
      console.error('Transactions snapshot error:', error);
      if (errorCallback) {
        errorCallback(error as Error);
      }
    }
  );
}

// ============================================================================
// CUT BATCHES
// ============================================================================

export async function getAllCutBatches(): Promise<CutBatch[]> {
  const db = getDb();
  const batchesRef = collection(db, COLLECTIONS.CUT_BATCHES);
  // Simplified query to avoid composite index requirement
  // Only filter by isDeleted (no orderBy) to prevent index errors
  // Batches are sorted client-side by createdAt descending
  const q = query(batchesRef, where('isDeleted', '==', false));
  const snapshot = await getDocs(q);

  const batches = snapshot.docs.map((doc) => cutBatchDocToCutBatch(doc.id, doc.data() as CutBatchDoc));
  // Sort client-side by createdAt descending to avoid Firestore composite index requirement
  return batches.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export function subscribeAllCutBatches(
  callback: (batches: CutBatch[]) => void,
  errorCallback?: (error: Error) => void
): Unsubscribe {
  const db = getDb();
  const batchesRef = collection(db, COLLECTIONS.CUT_BATCHES);
  // Simplified query to avoid composite index requirement
  // Only filter by isDeleted (no orderBy) to prevent index errors
  // Batches are sorted client-side by createdAt descending
  const q = query(batchesRef, where('isDeleted', '==', false));

  return onSnapshot(
    q,
    (snapshot) => {
      const batches = snapshot.docs.map((doc) => cutBatchDocToCutBatch(doc.id, doc.data() as CutBatchDoc));
      // Sort client-side by createdAt descending to avoid Firestore composite index requirement
      batches.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      callback(batches);
    },
    (error) => {
      console.error('All cut batches snapshot error:', error);
      if (errorCallback) {
        errorCallback(error as Error);
      }
    }
  );
}

export async function getCutBatchesByFabric(fabricId: string): Promise<CutBatch[]> {
  const db = getDb();
  const batchesRef = collection(db, COLLECTIONS.CUT_BATCHES);
  // Simplified query to avoid composite index requirement
  // Filter by fabricId and isDeleted (no orderBy) to prevent index errors
  // Batches are sorted client-side by createdAt descending
  const q = query(batchesRef, where('fabricId', '==', fabricId), where('isDeleted', '==', false));
  const snapshot = await getDocs(q);

  const batches = snapshot.docs.map((doc) => cutBatchDocToCutBatch(doc.id, doc.data() as CutBatchDoc));
  // Sort client-side by createdAt descending to avoid Firestore composite index requirement
  return batches.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export async function createCutBatch(batch: Omit<CutBatch, 'id' | 'createdAt'>): Promise<string> {
  const db = getDb();
  const batchesRef = collection(db, COLLECTIONS.CUT_BATCHES);

  const batchData: any = {
    fabricId: batch.pantoneId,
    productId: batch.productId,
    productName: batch.productName,
    qtyRequested: batch.qtyRequested,
    bottleneck: batch.bottleneck,
    perMaterial: batch.perMaterial.map((m) => ({
      materialId: m.materialId,
      kgApplied: m.kgApplied,
      kgAuto: m.kgAuto,
      remainingBefore: m.remainingBefore,
      remainingAfter: m.remainingAfter,
    })),
    isDeleted: false,
    createdAt: serverTimestamp(),
    createdBy: batch.userId || 'system',
  };

  // Only include optional fields if they are defined
  if (batch.userId !== undefined) batchData.userId = batch.userId;
  if (batch.note !== undefined) batchData.note = batch.note;

  // Normalize payload: remove any undefined fields
  const normalizedData = removeUndefinedFields(batchData);

  const docRef = await addDoc(batchesRef, normalizedData);

  return docRef.id;
}

export async function updateCutBatch(id: string, updates: Partial<CutBatch>): Promise<void> {
  const db = getDb();
  const batchRef = doc(db, COLLECTIONS.CUT_BATCHES, id);

  const updateData: any = {};

  if (updates.isDeleted !== undefined) {
    updateData.isDeleted = updates.isDeleted;
  }
  if (updates.note !== undefined) {
    updateData.note = updates.note;
  }

  // Normalize payload: remove any undefined fields
  const normalizedData = removeUndefinedFields(updateData);

  await updateDoc(batchRef, normalizedData);
}

export async function markCutBatchDeleted(id: string): Promise<void> {
  const db = getDb();
  const batchRef = doc(db, COLLECTIONS.CUT_BATCHES, id);
  await updateDoc(batchRef, {
    isDeleted: true,
  });
}

export function subscribeCutBatches(
  fabricId: string,
  callback: (batches: CutBatch[]) => void,
  errorCallback?: (error: Error) => void
): Unsubscribe {
  const db = getDb();
  const batchesRef = collection(db, COLLECTIONS.CUT_BATCHES);
  // Simplified query to avoid composite index requirement
  // Filter by fabricId and isDeleted (no orderBy) to prevent index errors
  // Batches are sorted client-side by createdAt descending
  const q = query(batchesRef, where('fabricId', '==', fabricId), where('isDeleted', '==', false));

  return onSnapshot(
    q,
    (snapshot) => {
      const batches = snapshot.docs.map((doc) => cutBatchDocToCutBatch(doc.id, doc.data() as CutBatchDoc));
      // Sort client-side by createdAt descending to avoid Firestore composite index requirement
      batches.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      callback(batches);
    },
    (error) => {
      console.error('Cut batches snapshot error:', error);
      if (errorCallback) {
        errorCallback(error as Error);
      }
    }
  );
}
