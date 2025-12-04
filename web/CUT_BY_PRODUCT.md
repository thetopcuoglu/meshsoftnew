# Cut by Product - Feature Documentation

## Overview

The "Cut by Product" workflow allows users to plan and execute cutting operations based on product BOMs (Bill of Materials). It computes capacity from remaining stock (`kalanKg`), plans required materials for a target quantity, and creates batch KESILEN transactions.

## Key Features

### 1. **Capacity Calculation from Remaining Stock**
- Uses `kalanKg` (not `kesilenKg`) for capacity estimation
- Formula: `pieces = floor(kalanKg * 1000 * (1 - wastePct/100) / gramsPerPiece)`
- Shows bottleneck material (the limiting factor)
- Per-material breakdown

### 2. **Quantity Planning**
- Enter target pieces (e.g., 150)
- Computes required kg per material: `reqKg = qty * gramsPerPiece / (1 - wastePct/100) / 1000`
- Shows comparison table: Remaining | Required | Delta
- Warns if required > remaining (but allows operation)

### 3. **Batch Transaction Creation**
- Creates one KESILEN transaction per component
- Rounded to 3 decimal places
- All transactions use current timestamp
- Optimistic UI with rollback on error

### 4. **Undo Functionality**
- 5-second window to undo
- Soft-deletes all transactions in the batch
- Recomputes totals from transaction log
- Auto-hides after timeout

### 5. **Validation**
- Product materials must be enabled for Pantone
- Quantity must be > 0
- Clear error messages in Turkish

## Architecture

### Pure Functions (Math Library)

Located in `planner.ts`:

```typescript
// Compute max pieces from remaining stock
function maxPiecesFromRemaining(
  pantone: Pantone,
  product: Product
): MaxPiecesResult | { error: string }

// Plan cut operation for quantity
function planCutByProduct(
  pantone: Pantone,
  product: Product,
  quantity: number
): CutPlan | { error: string }
```

Also added to `math.ts`:

```typescript
// Record multiple transactions in batch
function recordTransactionsBulk(
  pantone: Pantone,
  transactions: Transaction[]
): { pantone: Pantone; warnings: string[] }
```

### UI Component

Located in `components/CutByProduct.tsx`:

- Product dropdown (loads from storage)
- Max capacity display with bottleneck
- Quantity input with live planning
- Requirements table with warnings
- Confirm modal
- Undo snackbar

### Integration

Added to `app/pantone/[id]/page.tsx`:

```tsx
<CutByProduct
  pantone={pantone}
  onCutComplete={(updated) => setPantone(updated)}
/>
```

## User Flow

1. **Navigate to Pantone Detail** page
2. **Scroll to "Ürüne Göre Kesim"** section
3. **Select a product** from dropdown
   - See max capacity (e.g., "450 adet")
   - See bottleneck material
4. **Enter target quantity** (e.g., 150)
   - View requirements table
   - Check for warnings
5. **Click "Kesim Yap"**
   - Review confirmation modal
   - See per-material breakdown
6. **Click "Onayla"**
   - Transactions created
   - Success notification appears
7. **Optional: Click "Geri Al"** within 5 seconds
   - All transactions soft-deleted
   - Totals restored

## Formulas

### Max Pieces (from kalanKg)

```
For each component:
  availableGrams = kalanKg * 1000
  usableGrams = availableGrams * (1 - wastePct/100)
  pieces_c = floor(usableGrams / gramsPerPiece)

maxPieces = min(pieces_c across all components)
bottleneck = material with min pieces_c
```

### Required Kg (for target quantity)

```
For each component:
  reqKg = quantity * gramsPerPiece / (1 - wastePct/100) / 1000
  reqKg_rounded = round(reqKg * 1000) / 1000  // 3 decimals

exceeds = reqKg_rounded > kalanKg
```

## Example

Given:
- **Pantone**: TEST-001
- **Product**: Çocuk Takım
  - Suprem: 200g/piece, 10% waste
  - İki İplik: 150g/piece, 5% waste
  - Ribana: 50g/piece, 8% waste
- **Current Stock (kalanKg)**:
  - Suprem: 100 kg
  - İki İplik: 80 kg
  - Ribana: 50 kg

### Max Capacity Calculation:

```
Suprem: 100kg * 1000 * 0.9 / 200 = 450 pieces
İki İplik: 80kg * 1000 * 0.95 / 150 = 506 pieces
Ribana: 50kg * 1000 * 0.92 / 50 = 920 pieces

Max Pieces: 450 (Suprem is bottleneck)
```

### Cut 150 Pieces:

```
Suprem: 150 * 200 / 0.9 / 1000 = 33.333 kg
İki İplik: 150 * 150 / 0.95 / 1000 = 23.684 kg
Ribana: 150 * 50 / 0.92 / 1000 = 8.152 kg

Result:
- 3 KESILEN transactions created
- Suprem kalan: 100 - 33.333 = 66.667 kg
- İki İplik kalan: 80 - 23.684 = 56.316 kg
- Ribana kalan: 50 - 8.152 = 41.848 kg
```

## Turkish Labels

All UI text uses correct Turkish business terminology:

| Code | Turkish Label |
|------|---------------|
| ALINAN | Alınan (müşteri talebi) |
| VERILEN | Verilen (kumaşçıya sipariş) |
| GELEN | Gelen |
| KESILEN | Kesilen |
| Kalan | Remaining stock |
| Açık | Outstanding orders |
| İhtiyaç | Needed |

## Validation & Error Handling

### Errors (Block Operation):

1. **Product has non-enabled material**
   ```
   Ürün "X" için gerekli malzeme "Y" bu Pantone için etkin değil
   ```

2. **Invalid quantity**
   ```
   Miktar 0'dan büyük olmalı
   ```

### Warnings (Allow but Highlight):

1. **Required > Remaining**
   ```
   Bazı malzemeler için gerekli miktar kalan stoktan fazla.
   İşlem yine de devam edebilir ancak eksik stok olacaktır.
   ```

2. **KESILEN > GELEN** (from math library)
   ```
   Uyarı: [material] için kesilen (Xkg) gelen miktardan (Ykg) fazla
   ```

## Testing

### Unit Tests (`planner.test.ts`)

- ✅ Max pieces from kalanKg
- ✅ Zero stock returns 0 pieces
- ✅ Error when material not enabled
- ✅ Correct bottleneck identification
- ✅ Required kg for quantity that fits
- ✅ Flag exceeds when quantity too high
- ✅ Rounding to 3 decimals
- ✅ Integration: cut and verify remaining

### E2E Tests (`cut-by-product.spec.ts`)

- ✅ Complete cut by product flow
  - Create product with 3 components
  - Create Pantone with stock
  - Select product, see capacity
  - Enter quantity, see plan
  - Confirm, verify transactions created
- ✅ Error when product has non-enabled material
- ✅ Undo within 5 seconds
- ✅ Warning when required exceeds remaining

Run tests:
```bash
# Unit tests
cd meshsoftnew
npm run test:run

# E2E tests
cd web
npm run test:e2e
```

## State Management

### Optimistic Updates

```typescript
// 1. Update UI immediately
setPantone(updatedPantone);

// 2. Save to storage
await storage.saveTransactions(transactions);
await storage.savePantone(updatedPantone);

// 3. On error: rollback
catch (err) {
  setPantone(originalPantone);
  showError(err);
}
```

### Undo Implementation

```typescript
// 1. Store batch
setLastCutBatch(transactions);

// 2. Show notification with timeout
setShowUndo(true);
setTimeout(() => setShowUndo(false), 5000);

// 3. On undo: soft delete
for (const tx of batch) {
  await storage.updateTransaction({ ...tx, isDeleted: true });
}

// 4. Recompute from log
const allTxs = await storage.listTransactions(pantoneId);
const updated = recomputePantoneTotals(pantone, allTxs);
```

## Future Enhancements

### 1. Inverse Helper: "Cut by kg"
Add quick input per material:
```
Suprem: [30kg input] → Shows: ~135 pieces possible
```

### 2. Historical Cut Log
Track all cut operations with:
- Product name
- Quantity
- Timestamp
- Who executed (if multi-user)

### 3. Batch Templates
Save common cut patterns:
- "Standard Production Run"
- "Sample Order"
- "Rush Order"

### 4. Capacity Alerts
Notify when:
- Capacity drops below threshold
- Material becomes bottleneck
- Stock depleted

## API Reference

### `maxPiecesFromRemaining(pantone, product)`

**Returns:**
```typescript
{
  pieces: number;           // Min across components
  bottleneck: MaterialType; // Limiting material
  breakdown: Array<{        // Per-component details
    materialType: MaterialType;
    availableKg: number;
    gramsPerPiece: number;
    wastePct: number;
    pieces: number;
  }>;
}
```

**Or error:**
```typescript
{ error: string }
```

### `planCutByProduct(pantone, product, quantity)`

**Returns:**
```typescript
{
  perMaterial: Array<{
    materialType: MaterialType;
    remainingKg: number;
    requiredKg: number;
    exceeds: boolean;
  }>;
  totalPiecesRequested: number;
  bottleneck: MaterialType;
}
```

**Or error:**
```typescript
{ error: string }
```

### `recordTransactionsBulk(pantone, transactions[])`

**Returns:**
```typescript
{
  pantone: Pantone;    // Updated state
  warnings: string[];  // Any issues (e.g., KESILEN > GELEN)
}
```

## Troubleshooting

### Problem: Product not showing in dropdown

**Solution:** Ensure product is created in `/products` page first.

### Problem: Error "material not enabled"

**Solution:** Product requires materials that aren't enabled for this Pantone. Either:
1. Enable the material for the Pantone, or
2. Select a different product

### Problem: Undo button disappeared

**Solution:** Undo is only available for 5 seconds after cut. Operation is already finalized.

### Problem: Negative kalan values

**Solution:** This is expected when cutting exceeds remaining. The system allows but warns. `kalanKg = max(gelen - kesilen, 0)` will show 0, but the actual calculation is preserved.

### Problem: Decimal precision errors

**Solution:** All kg values are rounded to 3 decimal places using `Math.round(kg * 1000) / 1000`.

## Performance

- **Computation**: O(n) where n = number of components
- **Storage**: Batch transactions written in sequence
- **Optimistic UI**: Updates before storage for instant feedback
- **Recompute**: Only needed on undo, uses transaction log

---

**The Cut by Product feature provides a complete production planning workflow while maintaining the pure functional architecture and never re-implementing formulas from the math library.**
