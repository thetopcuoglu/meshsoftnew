# Kumaş Stok Yönetim Sistemi - Web Application

Production-grade Next.js 14 + TypeScript web application for Pantone-based textile stock management.

## 🎯 Overview

This application provides a clean, accessible UI for managing textile stock with the pure math library. It features:

- **Dashboard**: List and search Pantones with totals
- **Pantone Management**: Create, view, and manage fabrics
- **Transaction Tracking**: Add ALINAN/VERILEN/GELEN/KESILEN with edit/delete/undo
- **Products (BOM)**: Create products with dynamic components
- **Results Calculator**: Compute production capacity

## 🏗️ Architecture

### Core Principles

1. **No Formula Re-implementation**: All calculations use `lib/math-bridge.ts`
2. **Adapter Pattern**: Storage layer is swappable (currently localStorage)
3. **Runtime Validation**: Zod schemas validate all inputs
4. **Optimistic Updates**: UI updates immediately with rollback on error
5. **Türkçe Domain Terms**: Uses correct Turkish business terminology

### Project Structure

```
web/
├── app/                    # Next.js 14 App Router pages
│   ├── layout.tsx         # Root layout with navigation
│   ├── page.tsx           # Dashboard
│   ├── pantone/
│   │   ├── new/page.tsx   # Create Pantone form
│   │   └── [id]/page.tsx  # Fabric detail with transactions
│   └── products/
│       └── page.tsx       # Product BOM editor
├── components/
│   └── ui/                # Reusable UI components
│       ├── button.tsx
│       ├── input.tsx
│       ├── card.tsx
│       └── ...
├── lib/
│   ├── adapters/          # Data layer adapters
│   │   ├── storage-adapter.ts      # Interface
│   │   └── local-storage-adapter.ts # localStorage impl
│   ├── validation/
│   │   └── schemas.ts     # Zod validation schemas
│   ├── math-bridge.ts     # Bridge to pure math library
│   ├── types.ts           # TypeScript types
│   └── utils.ts           # Utility functions
└── tests/
    ├── unit/              # Unit tests (Vitest)
    └── e2e/               # Integration tests (Playwright)
```

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- npm 9+

### Installation

```bash
cd web
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### Build

```bash
npm run build
npm run start
```

### Deploy to Firebase Hosting

```bash
# Build and deploy in one command
npm run deploy

# Or manually:
npm run build
firebase deploy --only hosting
```

The `predeploy` hook in `firebase.json` automatically runs `npm run build` before deploying, ensuring the `out` folder exists.

### Testing

```bash
# Type checking
npm run type-check

# Unit tests
npm run test
npm run test:run

# E2E tests
npm run test:e2e
npm run test:e2e:ui

# Full validation
npm run validate
```

## 📋 Implementation Status

### ✅ Completed

- [x] Project structure and configuration
- [x] TypeScript setup with strict mode
- [x] Tailwind CSS configuration
- [x] Zod validation schemas
- [x] Storage adapter interface
- [x] localStorage adapter with serialization
- [x] Math library bridge (calls pure functions)
- [x] Type definitions
- [x] Utility functions
- [x] Base UI components (Button, Input)
- [x] App layout with navigation

### 🚧 To Complete

See `IMPLEMENTATION.md` for detailed implementation guide for:

- [ ] Remaining UI components (Card, Label, Select, etc.)
- [ ] Dashboard page implementation
- [ ] New Pantone page with form
- [ ] Fabric Detail page with tabs and transaction forms
- [ ] Products page with BOM editor
- [ ] Unit tests for adapters
- [ ] Integration tests with Playwright

## 🎨 Design System

### Colors

- Primary: Blue (#3B82F6)
- Success: Green (#10B981)
- Warning: Orange (#F59E0B)
- Destructive: Red (#EF4444)

### Typography

- Font: System UI stack
- Headings: Bold, larger sizes
- Body: Regular weight

### Spacing

- Consistent 4px grid
- Generous padding for touch targets

## 🔐 Validation

All user inputs are validated with Zod schemas before processing:

```typescript
// Example: Transaction validation
const CreateTransactionSchema = z.object({
  kg: z.number().positive('Miktar 0\'dan büyük olmalı'),
  materialType: MaterialTypeSchema,
  type: TransactionTypeSchema,
  date: z.date(),
});
```

Error messages are in Turkish for domain consistency.

## 📊 Data Flow

### Creating a Transaction

1. User fills form (validated by Zod)
2. Generate unique ID
3. Call `recordTransaction()` from math-bridge
4. Save to localStorage via adapter
5. Update Pantone state
6. Optimistic UI update
7. Rollback on error

### Computing Production Pieces

1. Select product from dropdown
2. Call `computePiecesForProduct()` with current Pantone state
3. Display pieces, breakdown, and bottleneck
4. Show warning if any material is limiting

## 🧪 Testing Strategy

### Unit Tests (Vitest)

Test adapters, utilities, and math bridge functions:

```typescript
describe('LocalStorageAdapter', () => {
  it('should save and retrieve pantone', async () => {
    const pantone = createPantone('P001', { pantoneCode: '123' }, ['suprem']);
    await storage.savePantone(pantone);
    const retrieved = await storage.getPantone('P001');
    expect(retrieved).toEqual(pantone);
  });
});
```

### Integration Tests (Playwright)

Test complete user flows:

```typescript
test('create pantone and add transaction', async ({ page }) => {
  await page.goto('/pantone/new');
  await page.fill('[name="pantoneCode"]', '19-4052');
  await page.check('[name="materials"][value="suprem"]');
  await page.click('button:has-text("Oluştur")');

  await page.click('text=ALINAN');
  await page.fill('[name="kg"]', '100');
  await page.click('button:has-text("Kaydet")');

  await expect(page.locator('text=100.00 kg')).toBeVisible();
});
```

## ♿ Accessibility

- Semantic HTML elements
- ARIA labels on all interactive elements
- Keyboard navigation (Tab, Enter, Escape)
- Focus indicators
- Screen reader tested

## 🔄 Swapping Storage Backend

To migrate from localStorage to Firebase/Supabase:

1. Create new adapter implementing `StorageAdapter`
2. Update import in pages:

```typescript
// Before
import { storage } from '@/lib/adapters/local-storage-adapter';

// After
import { storage } from '@/lib/adapters/firebase-adapter';
```

That's it! No UI code changes needed.

## 🌐 Turkish Business Terms

| English | Turkish (Domain) |
|---------|------------------|
| Customer demand | Alınan (müşteri talebi) |
| Order to supplier | Verilen (kumaşçıya sipariş) |
| Received | Gelen |
| Cut | Kesilen |
| Remaining | Kalan |
| Outstanding | Açık |
| Needed | İhtiyaç |

## 📝 Next Steps

1. Complete UI components following `IMPLEMENTATION.md`
2. Implement all pages with forms and validation
3. Add unit tests for adapters
4. Add E2E tests for critical flows
5. Run `npm run validate` to ensure zero TypeScript errors
6. Deploy to Vercel/Netlify

## 🤝 Contributing

1. All formulas must use `math-bridge.ts` - never re-implement
2. All inputs must be validated with Zod
3. Use Turkish labels for domain terms
4. Maintain accessibility standards
5. Write tests for new features

## 📄 License

MIT
