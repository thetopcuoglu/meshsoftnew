# Textile Stock Math Library

A pure TypeScript library for managing Pantone-based textile stock with deterministic, side-effect-free calculations.

## Features

- **Pure Functions**: All operations return new state, no mutations
- **Type-Safe**: Strongly typed with comprehensive TypeScript definitions
- **Framework-Free**: No external dependencies, works anywhere
- **Testable**: 100% pure functions with comprehensive test coverage
- **BOM Support**: Bill of Materials with waste calculations
- **Idempotent**: Update/delete operations use delta math for correctness

## Core Concepts

### Material Types

Fixed set of supported materials (note: no "tayt"):
- `suprem`
- `ikiIplik`
- `ribana`

### Stock Totals

Each material tracks these metrics:

| Field | Description | Type |
|-------|-------------|------|
| `alinanKg` | Ordered/requested amount | Base |
| `verilenKg` | Allocated/given out | Base |
| `gelenKg` | Received/arrived | Base |
| `kesilenKg` | Cut/used for production | Base |
| `kalanKg` | Remaining stock | Derived: `max(gelen - kesilen, 0)` |
| `acikKg` | Outstanding orders | Derived: `max(verilen - gelen, 0)` |
| `ihtiyacKg` | Still needed | Derived: `max(alinan - kesilen, 0)` |

### Transactions

Four transaction types track stock movements:
- `ALINAN`: Customer demand (Alınan - müşteri talebi)
- `VERILEN`: Order placed to fabric supplier (Verilen - kumaşçıya sipariş)
- `GELEN`: Received from supplier (Gelen)
- `KESILEN`: Cut for manufacturing (Kesilen)

### Overall Totals

Overall totals are computed as the **sum of per-material derived fields**, not as derived fields from sums. This preserves domain semantics:

```
overall.kalanKg = sum(material.kalanKg for each material)
overall.acikKg = sum(material.acikKg for each material)
overall.ihtiyacKg = sum(material.ihtiyacKg for each material)
```

**Example:** If material A has kalan=25 and material B has kalan=30, then overall.kalanKg=55, even if max(overall.gelen - overall.kesilen) would give a different value.

## Installation

```bash
npm install
```

## Usage

### Basic Stock Management

```typescript
import { createPantone, enableMaterials, recordTransaction } from './index.js';

// Create a new Pantone
let pantone = createPantone('P001', {
  pantoneCode: '19-4052',
  name: 'Classic Blue',
  colorHex: '#0f4c81'
});

// Enable materials
pantone = enableMaterials(pantone, ['suprem', 'ikiIplik']);

// Record transactions
const tx = {
  id: 'TX001',
  fabricId: pantone.id,
  materialType: 'suprem',
  type: 'ALINAN',
  kg: 100,
  date: new Date()
};

const result = recordTransaction(pantone, tx);
if (result.success) {
  pantone = result.data;
  console.log('Stock updated:', pantone.materials.suprem);
}
```

### Product BOM Calculations

```typescript
import { createProduct, computePiecesForProduct } from './index.js';

// Define a product with components
const productResult = createProduct('PRD001', 'Çocuk Takım', [
  {
    materialType: 'suprem',
    gramsPerPiece: 200,
    wastePct: 10  // 10% waste during cutting
  },
  {
    materialType: 'ikiIplik',
    gramsPerPiece: 150,
    wastePct: 5
  }
]);

if (productResult.success) {
  const product = productResult.data;

  // Calculate how many pieces can be made
  const calc = computePiecesForProduct(pantone, product);

  if (calc.success) {
    console.log(`Can produce: ${calc.data.pieces} pieces`);
    console.log(`Bottleneck: ${calc.data.bottleneck}`);

    calc.data.breakdown.forEach(b => {
      console.log(`${b.materialType}: ${b.pieces} pieces possible`);
    });
  }
}
```

### Update and Delete Transactions

```typescript
import { updateTransaction, softDeleteTransaction } from './index.js';

// Update existing transaction (idempotent)
const oldTx = { /* ... */ };
const newTx = { ...oldTx, kg: 150 };
const result = updateTransaction(pantone, oldTx, newTx);

// Soft delete (removes effect without deleting record)
pantone = softDeleteTransaction(pantone, oldTx);
```

### Recompute from Transaction Log

```typescript
import { recomputePantoneTotals } from './index.js';

// Rebuild state from scratch
const allTransactions = repo.listTransactions(pantone.id);
const recomputed = recomputePantoneTotals(pantone, allTransactions);
```

## Running the Demo

```bash
npm run demo
```

This will:
1. Create a Pantone with 3 materials
2. Record multiple transactions per material
3. Show per-material and overall totals
4. Calculate production capacity for a sample product
5. Demonstrate warnings (e.g., cutting more than received)

## Running Tests

```bash
# Run tests in watch mode
npm test

# Run once
npm run test:run

# With coverage
npm run test:coverage
```

Tests cover:
- ✅ Zero/negative input validation
- ✅ Update vs delete math correctness
- ✅ Crossing scenarios (GELEN < VERILEN, KESILEN > GELEN)
- ✅ Multi-component product min rule
- ✅ Idempotency when re-applying updates
- ✅ Transaction log recomputation
- ✅ BOM validation (gramsPerPiece > 0, 0 ≤ wastePct < 50)

## Architecture

```
types.ts         - Core type definitions
math.ts          - Pure calculation functions
products.ts      - BOM calculations
repo.memory.ts   - In-memory repository (swappable)
demo.ts          - Usage examples
math.test.ts     - Comprehensive tests
index.ts         - Public API exports
```

## Design Principles

1. **Immutability**: All functions return new state
2. **Pure Functions**: No side effects, deterministic
3. **Validation First**: Input validated before processing
4. **Delta Math**: Updates use +/- deltas for correctness
5. **Type Safety**: Leverage TypeScript's type system
6. **Testability**: 100% pure, easy to test

## API Reference

See [types.ts](./types.ts) for complete type definitions.

### Core Functions

- `createPantone(id, metadata)` - Create new Pantone
- `enableMaterials(pantone, materials)` - Enable material types
- `recordTransaction(pantone, tx)` - Record new transaction
- `updateTransaction(pantone, old, new)` - Update existing
- `softDeleteTransaction(pantone, tx)` - Remove transaction effect
- `recomputePantoneTotals(pantone, txs)` - Rebuild from log

### Product Functions

- `createProduct(id, name, components)` - Create product BOM
- `computePiecesForProduct(pantone, product)` - Calculate capacity
- `validateProduct(product)` - Validate BOM

### Repository

- `savePantone(pantone)` - Save Pantone
- `getPantone(id)` - Get by ID
- `listPantones()` - List all
- `saveTransaction(tx)` - Save transaction
- `listTransactions(fabricId?, material?)` - Query transactions
- `saveProduct(product)` - Save product
- `listProducts()` - List all products

## License

MIT
