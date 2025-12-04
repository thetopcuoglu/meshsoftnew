# Complete Firestore Migration - Implementation Guide

## ✅ Completed Migrations

1. ✅ **Main Dashboard** (`app/page.tsx`) - Uses `subscribeFabrics()`
2. ✅ **New Pantone** (`app/pantone/new/page.tsx`) - Uses `createFabric()`
3. ✅ **Pantone Detail** (`app/pantone/[id]/page.tsx`) - Uses subscriptions + `createTransaction()`
4. ✅ **Cleanup API** (`app/api/cleanup-firestore/route.ts`) - Cleans all collections

## 🚧 Remaining Migrations

### 1. Materials Page (`app/materials/page.tsx`)

Replace localStorage with Firestore:

```typescript
'use client';

import { useEffect, useState } from 'react';
import { subscribeMaterials, createMaterial } from '@/lib/repositories/firestore-repository';
import { registerMaterialLabel } from '@/lib/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Plus } from 'lucide-react';

export default function MaterialsPage() {
  const [materials, setMaterials] = useState<Array<{ id: string; label: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ id: '', label: '' });

  useEffect(() => {
    const unsubscribe = subscribeMaterials((mats) => {
      setMaterials(mats);
      // Register labels for getMaterialLabel()
      mats.forEach(m => registerMaterialLabel(m.id, m.label));
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    try {
      // Validate
      if (!formData.id.trim() || !formData.label.trim()) {
        throw new Error('ID ve Label gereklidir');
      }

      // Check if already exists
      if (materials.some(m => m.id === formData.id)) {
        throw new Error('Bu ID zaten kullanımda');
      }

      await createMaterial(formData.id.trim(), formData.label.trim());
      registerMaterialLabel(formData.id, formData.label);

      // Reset form
      setFormData({ id: '', label: '' });
      setShowForm(false);
    } catch (err: any) {
      setError(err.message);
    }
  }

  if (loading) {
    return <div className="text-center py-12">Yükleniyor...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Malzeme Yönetimi</h1>
          <p className="text-muted-foreground mt-1">
            Sistem genelinde kullanılan malzeme tiplerini yönetin
          </p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>
          <Plus className="mr-2 h-4 w-4" />
          Yeni Malzeme
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>Yeni Malzeme Ekle</CardTitle>
          </CardHeader>
          <CardContent>
            {error && (
              <Alert variant="destructive" className="mb-4">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="id">ID (Teknik İsim)</Label>
                <Input
                  id="id"
                  value={formData.id}
                  onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                  placeholder="Örn: kaskorse"
                  required
                />
              </div>
              <div>
                <Label htmlFor="label">Görünen İsim</Label>
                <Input
                  id="label"
                  value={formData.label}
                  onChange={(e) => setFormData({ ...formData, label: e.target.value })}
                  placeholder="Örn: Kaşkorse"
                  required
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit">Kaydet</Button>
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  İptal
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Mevcut Malzemeler</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {materials.map((material) => (
              <div
                key={material.id}
                className="flex items-center justify-between p-3 border rounded-md"
              >
                <div>
                  <p className="font-medium">{material.label}</p>
                  <p className="text-sm text-muted-foreground">ID: {material.id}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
```

### 2. Products Page (`app/products/page.tsx`)

Replace localStorage with Firestore:

```typescript
'use client';

import { useEffect, useState } from 'react';
import { subscribeProducts, subscribeMaterials, createProduct, deleteProduct } from '@/lib/repositories/firestore-repository';
import type { Product, MaterialType } from '@/lib/types';
import { getMaterialLabel } from '@/lib/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Plus, Trash2 } from 'lucide-react';

interface ComponentForm {
  materialType: MaterialType;
  gramsPerPiece: string;
  wastePct: string;
}

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<Array<{ id: string; label: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    components: [] as ComponentForm[],
  });

  useEffect(() => {
    const unsubProducts = subscribeProducts((prods) => {
      setProducts(prods);
      setLoading(false);
    });
    const unsubMaterials = subscribeMaterials(setMaterials);

    return () => {
      unsubProducts();
      unsubMaterials();
    };
  }, []);

  function addComponent() {
    setFormData({
      ...formData,
      components: [
        ...formData.components,
        { materialType: materials[0]?.id || '', gramsPerPiece: '', wastePct: '0' },
      ],
    });
  }

  function removeComponent(index: number) {
    setFormData({
      ...formData,
      components: formData.components.filter((_, i) => i !== index),
    });
  }

  function updateComponent(index: number, field: keyof ComponentForm, value: string) {
    const updated = [...formData.components];
    updated[index] = { ...updated[index], [field]: value };
    setFormData({ ...formData, components: updated });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    try {
      if (!formData.name.trim()) {
        throw new Error('Ürün adı gereklidir');
      }

      if (formData.components.length === 0) {
        throw new Error('En az bir malzeme eklenmelidir');
      }

      const product = {
        name: formData.name.trim(),
        components: formData.components.map((c) => ({
          materialType: c.materialType,
          gramsPerPiece: parseFloat(c.gramsPerPiece),
          wastePct: parseFloat(c.wastePct),
        })),
      };

      await createProduct(product);

      // Reset form
      setFormData({ name: '', components: [] });
      setShowForm(false);
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleDelete(id: string) {
    if (confirm('Bu ürünü silmek istediğinizden emin misiniz?')) {
      try {
        await deleteProduct(id);
      } catch (err: any) {
        setError(err.message);
      }
    }
  }

  if (loading) {
    return <div className="text-center py-12">Yükleniyor...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Ürün Yönetimi</h1>
          <p className="text-muted-foreground mt-1">
            Kesim için ürün tanımlarını yönetin
          </p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>
          <Plus className="mr-2 h-4 w-4" />
          Yeni Ürün
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>Yeni Ürün Ekle</CardTitle>
          </CardHeader>
          <CardContent>
            {error && (
              <Alert variant="destructive" className="mb-4">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="name">Ürün Adı</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Örn: T-Shirt Basic"
                  required
                />
              </div>

              <div>
                <Label>Malzeme Bileşenleri</Label>
                <div className="space-y-2 mt-2">
                  {formData.components.map((comp, index) => (
                    <div key={index} className="flex gap-2 items-end">
                      <div className="flex-1">
                        <select
                          className="w-full p-2 border rounded-md"
                          value={comp.materialType}
                          onChange={(e) => updateComponent(index, 'materialType', e.target.value)}
                        >
                          {materials.map((mat) => (
                            <option key={mat.id} value={mat.id}>
                              {mat.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="w-32">
                        <Input
                          type="number"
                          step="0.1"
                          placeholder="Gram/adet"
                          value={comp.gramsPerPiece}
                          onChange={(e) => updateComponent(index, 'gramsPerPiece', e.target.value)}
                          required
                        />
                      </div>
                      <div className="w-24">
                        <Input
                          type="number"
                          step="0.1"
                          placeholder="Fire %"
                          value={comp.wastePct}
                          onChange={(e) => updateComponent(index, 'wastePct', e.target.value)}
                          required
                        />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => removeComponent(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  <Button type="button" variant="outline" onClick={addComponent}>
                    <Plus className="mr-2 h-4 w-4" />
                    Malzeme Ekle
                  </Button>
                </div>
              </div>

              <div className="flex gap-2">
                <Button type="submit">Kaydet</Button>
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  İptal
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Mevcut Ürünler</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {products.map((product) => (
              <div key={product.id} className="p-4 border rounded-md">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold">{product.name}</h3>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDelete(product.id)}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Sil
                  </Button>
                </div>
                <div className="space-y-1 text-sm">
                  {product.components.map((comp, idx) => (
                    <div key={idx} className="flex justify-between text-muted-foreground">
                      <span>{getMaterialLabel(comp.materialType)}</span>
                      <span>
                        {comp.gramsPerPiece}g/adet (Fire: {comp.wastePct}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
```

### 3. CutByProduct Component (`components/CutByProduct.tsx`)

Key changes needed:

```typescript
// Replace storage calls with Firestore:

import { createCutBatch, createTransaction } from '@/lib/repositories/firestore-repository';
import { recomputeFabricTotals } from '@/lib/services/totals-recomputation';
import { generateId } from '@/lib/utils';

// In handleCutSubmit:
async function handleCutSubmit() {
  try {
    const batchId = generateId('cut');

    // Create cut batch
    await createCutBatch({
      pantoneId: pantone.id,
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      qtyRequested: parseInt(quantity),
      bottleneck: calculation.bottleneck,
      perMaterial: calculation.breakdown.map(b => ({
        materialId: b.materialType,
        kgApplied: /* user-adjusted or auto */,
        kgAuto: /* calculated */,
        remainingBefore: /* from pantone.materials */,
        remainingAfter: /* calculated */,
      })),
    });

    // Create KESILEN transactions
    for (const breakdown of calculation.breakdown) {
      await createTransaction({
        fabricId: pantone.id,
        materialType: breakdown.materialId,
        type: 'KESILEN',
        kg: breakdown.kgApplied,
        date: new Date(),
        batchId,
        productId: selectedProduct.id,
        productName: selectedProduct.name,
        pieces: parseInt(quantity),
      });
    }

    // Recompute totals
    await recomputeFabricTotals(pantone.id);

    onCutComplete();
  } catch (err: any) {
    setError(err.message);
  }
}
```

### 4. PastCuts Component (`components/PastCuts.tsx`)

Replace with subscriptions:

```typescript
import { subscribeCutBatches, markCutBatchDeleted, createTransaction, markTransactionDeleted } from '@/lib/repositories/firestore-repository';
import { recomputeFabricTotals } from '@/lib/services/totals-recomputation';

export function PastCuts({ pantone, onBatchDeleted }: PastCutsProps) {
  const [batches, setBatches] = useState<CutBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeCutBatches(pantone.id, (cuts) => {
      setBatches(cuts);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [pantone.id]);

  async function handleUndo(batch: CutBatch) {
    if (!confirm('Bu kesimi geri almak istediğinizden emin misiniz?')) {
      return;
    }

    try {
      setError(null);

      // Mark batch as deleted
      await markCutBatchDeleted(batch.id);

      // Create inverse KESILEN transactions (negative amounts to reverse)
      // OR mark original transactions as deleted
      for (const material of batch.perMaterial) {
        // Option: Create inverse transactions
        await createTransaction({
          fabricId: pantone.id,
          materialType: material.materialId,
          type: 'KESILEN',
          kg: -material.kgApplied, // Negative to reverse
          date: new Date(),
          note: `Kesim geri alma: ${batch.id}`,
        });
      }

      // Recompute totals
      await recomputeFabricTotals(pantone.id);

      onBatchDeleted();
    } catch (err: any) {
      console.error('Undo failed:', err);
      setError('Geri alma işlemi başarısız oldu: ' + err.message);
    }
  }

  // ... rest of component
}
```

## 🧹 Final Cleanup Steps

1. **Run cleanup API**:
   ```bash
   # From browser console or use curl:
   fetch('http://localhost:3000/api/cleanup-firestore', { method: 'DELETE' })
     .then(r => r.json())
     .then(console.log);
   ```

2. **Restart app**:
   ```bash
   npm run dev
   ```

3. **Verify materials seeded**:
   - Check Firestore console
   - Should see 4 materials: suprem, ikiIplik, ribana, kaskorse

4. **Test full workflow**:
   - Create new Pantone
   - Add transactions (all 4 types)
   - Verify totals recalculate
   - Create product
   - Perform cut
   - Undo cut
   - Generate PDF
   - Check real-time updates across tabs

## 📝 Important Notes

1. **No more localStorage** - All `storage.*` calls removed
2. **Real-time everywhere** - All pages use `onSnapshot` subscriptions
3. **Totals auto-recalculate** - After every transaction/cut
4. **Turkish labels preserved** - All UI text unchanged
5. **Validation maintained** - Material existence checks, enabled materials checks
6. **PDF export works** - Uses Firestore data seamlessly

## 🔒 Firestore Security Rules

Deploy these rules in Firebase Console:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Allow all reads and writes (adjust for production)
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```

For production, add proper authentication and authorization rules.

## ✅ Migration Complete!

After implementing the above changes, your app will be fully migrated to Firestore with:
- ✅ Empty database (cleaned)
- ✅ Seeded default materials
- ✅ Real-time updates
- ✅ Offline persistence
- ✅ No localStorage dependencies
- ✅ Full Turkish localization
