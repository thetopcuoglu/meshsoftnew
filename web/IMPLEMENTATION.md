# Textile Stock Web App - Implementation Guide

This document provides a complete guide to finish building the production-grade Next.js application.

## ✅ Completed

1. Project structure and configuration
2. Zod validation schemas
3. Storage adapter with localStorage persistence
4. Math library bridge
5. Core utilities and types
6. Basic UI components (Button, Input)

## 📋 Remaining Implementation

### 1. UI Components (components/ui/)

Create these components following the shadcn/ui pattern:

#### card.tsx
```typescript
export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('rounded-lg border bg-card text-card-foreground shadow-sm', className)}>{children}</div>;
}

export function CardHeader({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('flex flex-col space-y-1.5 p-6', className)}>{children}</div>;
}

export function CardTitle({ children, className }: { children: React.ReactNode; className?: string }) {
  return <h3 className={cn('text-2xl font-semibold leading-none tracking-tight', className)}>{children}</h3>;
}

export function CardContent({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('p-6 pt-0', className)}>{children}</div>;
}
```

#### label.tsx, select.tsx, textarea.tsx, badge.tsx, alert.tsx
Follow similar patterns with proper a11y attributes.

### 2. App Layout (app/layout.tsx)

```typescript
import './globals.css';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Kumaş Stok Takip',
  description: 'Pantone bazlı kumaş stok yönetim sistemi',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body>
        <nav className="border-b">
          <div className="container mx-auto px-4 py-4 flex gap-6">
            <Link href="/" className="font-semibold">Dashboard</Link>
            <Link href="/pantone/new">Yeni Pantone</Link>
            <Link href="/products">Ürünler</Link>
          </div>
        </nav>
        <main className="container mx-auto px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
```

### 3. Dashboard Page (app/page.tsx)

Key features:
- List all Pantones with cards
- Show per-material and overall totals
- Search/filter functionality
- Link to detail pages

```typescript
'use client';

import { useEffect, useState } from 'react';
import { storage } from '@/lib/adapters/local-storage-adapter';
import type { Pantone } from '@/lib/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Link from 'next/link';

export default function Dashboard() {
  const [pantones, setPantones] = useState<Pantone[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    loadPantones();
  }, []);

  async function loadPantones() {
    const data = await storage.listPantones();
    setPantones(data);
  }

  const filtered = pantones.filter(p =>
    p.metadata.pantoneCode.toLowerCase().includes(search.toLowerCase()) ||
    p.metadata.name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Kumaş Stok Yönetimi</h1>
        <Link href="/pantone/new">
          <Button>+ Yeni Pantone</Button>
        </Link>
      </div>

      <Input
        placeholder="Pantone kodu veya isim ile ara..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map(pantone => (
          <Link key={pantone.id} href={`/pantone/${pantone.id}`}>
            <Card className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader>
                <CardTitle>{pantone.metadata.pantoneCode}</CardTitle>
                {pantone.metadata.name && <p className="text-sm text-muted-foreground">{pantone.metadata.name}</p>}
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>Gelen:</span>
                    <span className="font-semibold">{pantone.overallTotals.gelenKg.toFixed(2)} kg</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Kesilen:</span>
                    <span className="font-semibold">{pantone.overallTotals.kesilenKg.toFixed(2)} kg</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Kalan:</span>
                    <span className="font-semibold text-green-600">{pantone.overallTotals.kalanKg.toFixed(2)} kg</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
```

### 4. New Pantone Page (app/pantone/new/page.tsx)

Features:
- Form with pantoneCode, name, colorHex
- Material selection checkboxes (suprem, ikiIplik, ribana)
- Optional image upload
- Zod validation
- Create and redirect to detail page

### 5. Fabric Detail Page (app/pantone/[id]/page.tsx)

This is the most complex page with:

#### Tab Navigation per Material
- One tab per enabled material
- Each tab shows transaction forms and totals

#### Transaction Forms (4 types)
Create a component `TransactionForm.tsx` with:
- Type selector (ALINAN/VERILEN/GELEN/KESILEN)
- Date picker
- KG input with validation
- Submit with optimistic updates

#### Transaction List
- Filterable by type
- Edit/Delete with undo
- Soft delete support
- Warning display if KESILEN > GELEN

#### Results Panel
- Product selector
- Compute pieces button
- Display breakdown and bottleneck

### 6. Products Page (app/products/page.tsx)

Features:
- List all products
- Create/Edit/Delete products
- Dynamic component rows:
  - Material type dropdown
  - Grams per piece input
  - Waste % input
  - Add/Remove row buttons
- Zod validation for each component

### 7. Testing Setup

#### vitest.config.ts
```typescript
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
});
```

#### playwright.config.ts
```typescript
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
});
```

#### tests/unit/adapters.test.ts
Test localStorage adapter CRUD operations.

#### tests/e2e/pantone-flow.spec.ts
```typescript
import { test, expect } from '@playwright/test';

test('create and view pantone', async ({ page }) => {
  await page.goto('/');
  await page.click('text=Yeni Pantone');

  await page.fill('[name="pantoneCode"]', '19-4052');
  await page.fill('[name="name"]', 'Test Blue');
  await page.check('[name="materials"][value="suprem"]');

  await page.click('button:has-text("Oluştur")');

  await expect(page).toHaveURL(/\/pantone\/.+/);
  await expect(page.locator('h1')).toContainText('19-4052');
});
```

## 🎨 Design Principles

1. **Minimal & Clean**: Use ample whitespace, clear typography
2. **Consistent Colors**: Primary blue, success green, destructive red
3. **Accessible**: ARIA labels, keyboard navigation, focus states
4. **Responsive**: Mobile-first design with Tailwind breakpoints

## 🔑 Key Implementation Notes

1. **Never Re-implement Formulas**: Always call `math-bridge.ts` functions
2. **Optimistic Updates**: Update UI immediately, rollback on error
3. **Turkish Labels**: Use TRANSACTION_LABELS and MATERIAL_LABELS constants
4. **Validation**: Zod schemas on all inputs before calling math functions
5. **Adapter Pattern**: All data access through StorageAdapter interface

## 📦 Installation

```bash
cd web
npm install
npm run dev
```

## ✅ Validation Checklist

- [ ] `npm run type-check` passes with 0 errors
- [ ] `npm run test:run` passes all unit tests
- [ ] `npm run test:e2e` passes integration tests
- [ ] `npm run build` completes successfully
- [ ] All pages load without errors
- [ ] Forms validate with Zod
- [ ] Optimistic updates work with rollback
- [ ] localStorage persists across reloads
- [ ] Keyboard navigation works
- [ ] Screen reader accessible

## 🚀 Next Steps (Future DB Integration)

To swap localStorage for Firebase/Supabase:

1. Create new adapter implementing `StorageAdapter` interface
2. Update imports to use new adapter
3. No UI code changes needed!

Example:
```typescript
// lib/adapters/firebase-adapter.ts
export class FirebaseAdapter implements StorageAdapter {
  async savePantone(pantone: Pantone) {
    await setDoc(doc(db, 'pantones', pantone.id), pantone);
  }
  // ... implement other methods
}

// Then just swap:
// import { storage } from './firebase-adapter';
```
