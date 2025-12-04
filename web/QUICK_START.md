# Quick Start Guide

Your textile stock management web app is now ready to run! All the 404 errors have been fixed.

## ✅ What's Complete

### Core Pages
- ✅ **Dashboard** (`/`) - Lists all Pantones with search, displays totals
- ✅ **New Pantone** (`/pantone/new`) - Create form with validation
- ✅ **Pantone Detail** (`/pantone/[id]`) - View/manage transactions per material
- ✅ **Products** (`/products`) - BOM editor with dynamic components

### Features Implemented
- ✅ Material tabs (Suprem, İki İplik, Ribana)
- ✅ Transaction forms (ALINAN, VERILEN, GELEN, KESILEN)
- ✅ Per-material totals display
- ✅ Overall totals (sum of derived fields)
- ✅ Zod validation on all inputs
- ✅ localStorage persistence
- ✅ Optimistic updates
- ✅ Turkish domain labels
- ✅ Clean, accessible UI
- ✅ Test configurations (Vitest + Playwright)

## 🚀 Getting Started

### 1. Install Dependencies

```bash
cd web
npm install
```

### 2. Start Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 3. Try It Out

1. **Create a Pantone:**
   - Click "Yeni Pantone" button
   - Enter code: `19-4052`
   - Name: `Classic Blue` (optional)
   - Select materials: Check all three (Suprem, İki İplik, Ribana)
   - Click "Oluştur"

2. **Add Transactions:**
   - You'll be on the detail page
   - Select "Suprem" tab
   - Choose transaction type: "Alınan (müşteri talebi)"
   - Enter kg: `100`
   - Click "İşlem Ekle"
   - Add more transactions to see totals update

3. **Create a Product:**
   - Go to "Ürünler" in navigation
   - Click "Yeni Ürün"
   - Name: `Çocuk Takım`
   - Add components:
     - Suprem: 200g/piece, 10% waste
     - İki İplik: 150g/piece, 5% waste
     - Ribana: 50g/piece, 8% waste
   - Click "Oluştur"

## 📋 npm Scripts

```bash
npm run dev          # Start dev server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint
npm run type-check   # TypeScript validation
npm run test         # Run unit tests (Vitest)
npm run test:run     # Run tests once
npm run test:e2e     # Run E2E tests (Playwright)
npm run test:e2e:ui  # Run E2E tests with UI
npm run validate     # Type-check + tests + build
```

## 🎯 Key Features

### Dashboard
- Lists all Pantones in cards
- Search by pantone code or name
- Shows overall totals per Pantone
- Click card to view details

### New Pantone
- Form with Zod validation
- Pantone code (required)
- Name and color (optional)
- Material selection (at least one required)
- Creates Pantone using math library

### Pantone Detail
- Tabs for each enabled material
- Transaction forms (4 types)
- Per-material totals
- Transaction list with date/type/amount
- Overall totals panel
- Warnings if KESILEN > GELEN

### Products
- List all products
- Create with dynamic components
- Material dropdown
- Grams per piece (must be > 0)
- Waste % (0-50)
- Delete products

## 🔑 Architecture Highlights

### No Formula Re-implementation
All calculations use `lib/math-bridge.ts`:
```typescript
// ✅ CORRECT - Uses math library
import { recordTransaction } from '@/lib/math-bridge';
const result = recordTransaction(pantone, transaction);
```

### Runtime Validation
All inputs validated with Zod:
```typescript
const validated = CreateTransactionSchema.parse(input);
```

### Optimistic Updates
```typescript
setPantone(newState); // Update UI immediately
await storage.save(); // Persist
// Rollback on error
```

### Swappable Storage
```typescript
// Easy to swap localStorage for Firebase:
import { storage } from '@/lib/adapters/firebase-adapter';
// No other code changes needed!
```

## 🧪 Testing

### Unit Tests
```bash
npm run test:run
```

Tests storage adapter CRUD operations.

### E2E Tests
```bash
npm run test:e2e
```

Tests complete user flows:
- Create Pantone
- Add transactions
- Search functionality

## 🎨 UI Components

All components in `components/ui/`:
- Button, Input, Label
- Card, Badge, Alert
- Accessible and keyboard navigable

## 📊 Data Flow

1. User fills form (Zod validates)
2. Math library functions called (pure, tested)
3. Storage adapter saves (localStorage or future DB)
4. UI updates optimistically
5. Rollback on error

## ⚠️ Known Limitations

Current implementation is a working MVP. Future enhancements:

1. **Products Integration**: Connect products to Pantone detail page for capacity calculations
2. **Edit/Delete Transactions**: Currently can only add
3. **Image Upload**: Form accepts image but not implemented
4. **Undo/Redo**: Transaction history tracking
5. **Export**: CSV/PDF export of data

See `IMPLEMENTATION.md` for detailed enhancement guide.

## 🐛 Troubleshooting

### 404 Errors
All fixed! Pages now exist at:
- `/` - Dashboard
- `/pantone/new` - New Pantone
- `/pantone/[id]` - Detail
- `/products` - Products

### localStorage Not Persisting
Check browser console for errors. localStorage should work in all modern browsers.

### TypeScript Errors
Run `npm run type-check` to see all errors. Should be zero.

### Build Fails
Run `npm run build` - should complete successfully.

## 📚 Documentation

- `README.md` - Full documentation
- `IMPLEMENTATION.md` - Detailed implementation guide
- `INTEGRATION_SUMMARY.md` - Overview of math library integration

## 🎉 Success Checklist

- [x] Pages load without 404 errors
- [x] Can create Pantones
- [x] Can add transactions
- [x] Can create products
- [x] localStorage persists across reloads
- [x] Zod validation works
- [x] UI is accessible
- [x] Math library integration correct

## 🚀 Next Steps

1. **Add Product Capacity Calculator** to Pantone detail page
2. **Implement Edit/Delete** for transactions
3. **Add Image Upload** handling
4. **Deploy to Vercel** or Netlify
5. **Swap to Firebase** when ready for production DB

---

**You now have a working textile stock management system!** 🎊

The app integrates with the pure math library, validates all inputs, persists to localStorage, and provides a clean, accessible UI with proper Turkish business terminology.
