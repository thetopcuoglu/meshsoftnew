# Firestore Migration Guide

## ✅ Completed Steps

### 1. Firebase Setup
- ✅ Installed Firebase SDK (`firebase` package)
- ✅ Created `lib/firebase.ts` with initialization and offline persistence
- ✅ Firestore configuration with IndexedDB persistence enabled

### 2. Type System
- ✅ Created `lib/firestore-types.ts` with Firestore-compatible document types
- ✅ Types include: `FabricDoc`, `MaterialDoc`, `ProductDoc`, `TransactionDoc`, `CutBatchDoc`

### 3. Repository Layer
- ✅ Created `lib/repositories/firestore-repository.ts` with full CRUD operations
- ✅ Conversion functions between domain models and Firestore documents
- ✅ Subscription-based real-time updates with `onSnapshot`
- ✅ Collections:
  - `fabrics` (Pantones)
  - `materials`
  - `products`
  - `transactions`
  - `cutBatches`

### 4. Services
- ✅ Created `lib/services/totals-recomputation.ts` for client-side totals calculation
- ✅ Created `lib/services/seed-materials.ts` for default materials seeding
- ✅ Default materials: `suprem`, `ikiIplik`, `ribana`, `kaskorse`

### 5. UI Updates
- ✅ Updated main dashboard (`app/page.tsx`) to use Firestore subscriptions
- ✅ Firebase initialization on app start
- ✅ Automatic materials seeding

## 🚧 Remaining Work

### Priority 1: Core Pages Migration

#### 1. New Pantone Page (`app/pantone/new/page.tsx`)
**Current:** Uses `storage.createPantone()`
**Need:** Use `createFabric()` from firestore-repository

```typescript
// Replace:
await storage.createPantone(newPantone);

// With:
await createFabric(newPantone);
```

#### 2. Pantone Detail Page (`app/pantone/[id]/page.tsx`)
**Current:** Uses `storage.getPantone()` and `storage.listTransactions()`
**Need:** Use `subscribeFabric()` and `subscribeTransactions()`

```typescript
// Replace loading pattern with subscriptions:
useEffect(() => {
  const unsubFabric = subscribeFabric(id, setPantone);
  const unsubTxs = subscribeTransactions(id, setTransactions);
  return () => {
    unsubFabric();
    unsubTxs();
  };
}, [id]);
```

**Also update transaction creation:**
```typescript
// After creating transaction:
await createTransaction(newTransaction);
// Recompute totals:
await recomputeFabricTotals(pantone.id);
```

#### 3. Materials Page (`app/materials/page.tsx`)
**Current:** Uses localStorage for materials
**Need:** Use `subscribeMaterials()` and `createMaterial()`

```typescript
useEffect(() => {
  const unsubscribe = subscribeMaterials(setMaterials);
  return () => unsubscribe();
}, []);

// For creating:
await createMaterial(newId, newLabel);
// Update in-memory registry:
registerMaterialLabel(newId, newLabel);
```

#### 4. Products Page (`app/products/page.tsx`)
**Current:** Uses localStorage for products
**Need:** Use `subscribeProducts()` and `createProduct()`

```typescript
useEffect(() => {
  const unsubscribe = subscribeProducts(setProducts);
  return () => unsubscribe();
}, []);

// For creating/updating:
await createProduct(newProduct);
await updateProduct(productId, updates);
```

### Priority 2: Component Updates

#### 1. `CutByProduct` Component
**Need:** Update to use Firestore operations
- Replace `recordCutBatch()` with `createCutBatch()`
- Create transactions for the cut
- Call `recomputeFabricTotals()` after

#### 2. `PastCuts` Component
**Need:** Update to use Firestore subscriptions
- Use `subscribeCutBatches(fabricId, callback)`
- Update undo logic to use `markCutBatchDeleted()` and `markTransactionDeleted()`
- Recompute totals after undo

### Priority 3: Business Logic Migration

#### Transaction Recording (`lib/math-bridge.ts`)
**Update `recordTransaction` function:**

```typescript
export async function recordTransaction(
  pantoneId: string,
  transaction: Omit<Transaction, 'id'>
): Promise<string> {
  // Create transaction in Firestore
  const txId = await createTransaction(transaction);

  // Recompute totals
  await recomputeFabricTotals(pantoneId);

  return txId;
}
```

#### Cut Batch Recording
**Update cut batch creation:**

```typescript
export async function recordCutBatch(
  pantoneId: string,
  batch: Omit<CutBatch, 'id' | 'createdAt'>,
  transactions: Array<Omit<Transaction, 'id'>>
): Promise<string> {
  // Create batch
  const batchId = await createCutBatch(batch);

  // Create all transactions
  await Promise.all(
    transactions.map(tx => createTransaction({ ...tx, batchId }))
  );

  // Recompute totals once
  await recomputeFabricTotals(pantoneId);

  return batchId;
}
```

## 📋 Validation Rules to Keep

### 1. Material Validation
Before any transaction:
```typescript
// Check material exists in materials collection
const exists = await materialExists(materialId);
if (!exists) {
  throw new Error(`Malzeme bulunamadı: ${materialId}`);
}

// Check material is enabled for this fabric
if (!fabric.enabledMaterials.has(materialId)) {
  throw new Error(`Bu malzeme bu Pantone için etkin değil: ${materialId}`);
}
```

### 2. Product Component Validation
Before creating product:
```typescript
// Verify all materials exist
for (const component of product.components) {
  const exists = await materialExists(component.materialType);
  if (!exists) {
    throw new Error(`Malzeme bulunamadı: ${component.materialType}`);
  }
}
```

## 🔒 Security Considerations

### Firestore Rules (To be added)
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Allow read to all authenticated users
    match /fabrics/{fabric} {
      allow read: if true; // Or add auth
      allow write: if true; // Add proper auth
    }

    match /materials/{material} {
      allow read: if true;
      allow write: if true; // Restrict to admin
    }

    match /products/{product} {
      allow read: if true;
      allow write: if true;
    }

    match /transactions/{transaction} {
      allow read: if true;
      allow write: if true;
    }

    match /cutBatches/{batch} {
      allow read: if true;
      allow write: if true;
    }
  }
}
```

## 📊 Data Migration Script (Optional)

If you have existing localStorage data to migrate:

```typescript
// lib/migration/migrate-to-firestore.ts
import { storage } from '@/lib/adapters/local-storage-adapter';
import { createFabric, createTransaction, createProduct } from '@/lib/repositories/firestore-repository';

export async function migrateLocalStorageToFirestore() {
  // Migrate pantones
  const pantones = await storage.listPantones();
  for (const pantone of pantones) {
    await createFabric(pantone);
  }

  // Migrate transactions
  // ... similar pattern

  console.log('Migration complete!');
}
```

## 🎯 Testing Checklist

- [ ] Dashboard loads fabrics from Firestore
- [ ] Can create new Pantone/fabric
- [ ] Can view Pantone detail with real-time updates
- [ ] Can add materials and they persist
- [ ] Can create products
- [ ] Can record transactions (all types)
- [ ] Totals recalculate correctly
- [ ] Can create cut batches
- [ ] Can undo cut batches
- [ ] PDF export still works
- [ ] Offline mode works (IndexedDB persistence)
- [ ] Real-time updates work across tabs

## 🚀 Deployment Notes

1. Deploy Firestore rules from Firebase Console
2. Verify offline persistence works
3. Consider adding Firestore indexes for complex queries
4. Monitor Firestore usage/costs
5. Optional: Add Cloud Functions for totals recomputation (more reliable than client-side)

## 📝 Next Steps

1. Complete the UI component migrations listed above
2. Test all CRUD operations
3. Add proper error handling
4. Add loading states for Firestore operations
5. Consider adding optimistic UI updates
6. Add Firestore security rules
7. Deploy and monitor
