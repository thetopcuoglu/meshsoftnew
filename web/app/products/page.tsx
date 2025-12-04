'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  subscribeProducts,
  subscribeMaterials,
  createProduct,
  updateProduct,
  deleteProduct
} from '@/lib/repositories/firestore-repository';
import { registerMaterialLabel, getMaterialLabel } from '@/lib/types';
import type { Product, ProductComponent } from '@/lib/types';
import { ArrowLeft, Plus, Trash2, AlertTriangle, CheckCircle, X, ExternalLink, Edit2 } from 'lucide-react';

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<Array<{ id: string; label: string }>>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [indexErrorUrl, setIndexErrorUrl] = useState<string | null>(null);

  // Form state
  const [productName, setProductName] = useState('');
  const [components, setComponents] = useState<ProductComponent[]>([
    { materialId: '', gramsPerPiece: 0, wastePct: 0 }
  ]);

  // Edit state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editProductName, setEditProductName] = useState('');
  const [editComponents, setEditComponents] = useState<ProductComponent[]>([]);
  const [editSubmitting, setEditSubmitting] = useState(false);

  useEffect(() => {
    // Subscribe to products with error handling
    // Note: If you need compound filtering (isActive + orderBy name), create the Firestore index at indexErrorUrl
    const unsubProducts = subscribeProducts(
      (prods) => {
        setProducts(prods.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()));
        setProductsLoading(false);
        setIndexErrorUrl(null); // Clear index error on success
      },
      (err: any) => {
        console.error('Error loading products:', err);
        setProductsLoading(false);

        // Check if it's a Firestore index error (failed-precondition)
        if (err.code === 'failed-precondition' || err.message?.includes('index')) {
          // Extract the index creation URL from the error message
          const match = err.message.match(/(https:\/\/console\.firebase\.google\.com[^\s]+)/);
          if (match) {
            setIndexErrorUrl(match[1]);
          } else {
            setIndexErrorUrl('https://console.firebase.google.com');
          }
        } else {
          // For other errors, show in the error state
          setError(err.message || 'Ürünler yüklenirken hata oluştu');
        }
      }
    );

    // Subscribe to materials with error handling
    const unsubMaterials = subscribeMaterials(
      (mats) => {
        setMaterials(mats);
        // Register labels for getMaterialLabel()
        mats.forEach((m) => registerMaterialLabel(m.id, m.label));
      },
      (err) => {
        console.error('Error loading materials:', err);
        setError(err.message || 'Malzemeler yüklenirken hata oluştu');
      }
    );

    return () => {
      unsubProducts();
      unsubMaterials();
    };
  }, []);

  const addComponent = () => {
    setComponents([...components, { materialId: '', gramsPerPiece: 0, wastePct: 0 }]);
  };

  const removeComponent = (index: number) => {
    if (components.length === 1) return; // Keep at least one
    setComponents(components.filter((_, i) => i !== index));
  };

  const updateComponent = (index: number, field: keyof ProductComponent, value: string | number) => {
    const updated = [...components];
    updated[index] = { ...updated[index], [field]: value };
    setComponents(updated);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);

    try {
      // Validate
      const name = productName.trim();
      if (!name) {
        throw new Error('Ürün adı gereklidir');
      }

      // Validate components
      if (components.length === 0) {
        throw new Error('En az bir bileşen gereklidir');
      }

      for (let i = 0; i < components.length; i++) {
        const comp = components[i];
        if (!comp.materialId) {
          throw new Error(`Bileşen ${i + 1}: Malzeme seçmelisiniz`);
        }
        if (comp.gramsPerPiece <= 0) {
          throw new Error(`Bileşen ${i + 1}: Gram/adet pozitif olmalıdır`);
        }
        if (comp.wastePct < 0 || comp.wastePct > 100) {
          throw new Error(`Bileşen ${i + 1}: Fire yüzdesi 0-100 arasında olmalıdır`);
        }
      }

      // Create product
      await createProduct({
        name,
        components: components.map(c => ({
          materialId: c.materialId,
          gramsPerPiece: Number(c.gramsPerPiece),
          wastePct: Number(c.wastePct)
        }))
      });

      // Reset form
      setProductName('');
      setComponents([{ materialId: '', gramsPerPiece: 0, wastePct: 0 }]);
      setSuccess(`"${name}" ürünü başarıyla eklendi!`);

      // Clear success after 3 seconds
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Ürün eklenemedi');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (productId: string, productName: string) => {
    if (!confirm(`"${productName}" ürününü silmek istediğinize emin misiniz?`)) {
      return;
    }

    try {
      await deleteProduct(productId);
      setSuccess(`"${productName}" ürünü silindi`);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Ürün silinemedi');
    }
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setEditProductName(product.name);
    setEditComponents(product.components.map(c => ({ ...c })));
    setError('');
    setSuccess('');
  };

  const handleCancelEdit = () => {
    setEditingProduct(null);
    setEditProductName('');
    setEditComponents([]);
  };

  const addEditComponent = () => {
    setEditComponents([...editComponents, { materialId: '', gramsPerPiece: 0, wastePct: 0 }]);
  };

  const removeEditComponent = (index: number) => {
    if (editComponents.length === 1) return;
    setEditComponents(editComponents.filter((_, i) => i !== index));
  };

  const updateEditComponent = (index: number, field: keyof ProductComponent, value: string | number) => {
    const updated = [...editComponents];
    updated[index] = { ...updated[index], [field]: value };
    setEditComponents(updated);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    setError('');
    setSuccess('');
    setEditSubmitting(true);

    try {
      // Validate
      const name = editProductName.trim();
      if (!name) {
        throw new Error('Ürün adı gereklidir');
      }

      if (editComponents.length === 0) {
        throw new Error('En az bir bileşen gereklidir');
      }

      for (let i = 0; i < editComponents.length; i++) {
        const comp = editComponents[i];
        if (!comp.materialId) {
          throw new Error(`Bileşen ${i + 1}: Malzeme seçmelisiniz`);
        }
        if (comp.gramsPerPiece <= 0) {
          throw new Error(`Bileşen ${i + 1}: Gram/adet pozitif olmalıdır`);
        }
        if (comp.wastePct < 0 || comp.wastePct > 100) {
          throw new Error(`Bileşen ${i + 1}: Fire yüzdesi 0-100 arasında olmalıdır`);
        }
      }

      // Update product
      await updateProduct(editingProduct.id, {
        name,
        components: editComponents.map(c => ({
          materialId: c.materialId,
          gramsPerPiece: Number(c.gramsPerPiece),
          wastePct: Number(c.wastePct)
        }))
      });

      setSuccess(`"${name}" ürünü başarıyla güncellendi!`);
      setTimeout(() => setSuccess(''), 3000);
      handleCancelEdit();
    } catch (err: any) {
      setError(err.message || 'Ürün güncellenemedi');
    } finally {
      setEditSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 p-6">
      {/* Header */}
      <div>
        <Link
          href="/"
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Ana Sayfa
        </Link>
        <h1 className="text-3xl font-bold">Ürün Yönetimi</h1>
        <p className="text-muted-foreground mt-2">
          Ürünler ve BOM (Malzeme Listesi) bilgilerini yönetin.
        </p>
      </div>

      {/* Index Error Alert - Inline, Closable, No Layout Shift */}
      {indexErrorUrl && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2 flex items-start gap-3 max-w-full overflow-hidden">
          <AlertTriangle className="h-4 w-4 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 text-sm">
            <p className="font-medium text-red-800 mb-1">Firestore İndeks Gerekli</p>
            <p className="text-red-700 break-words">
              Bu sorgu için Firestore indeksi oluşturmanız gerekiyor. Aşağıdaki bağlantıya tıklayarak indeksi oluşturun:
            </p>
            <a
              href={indexErrorUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-red-800 underline hover:text-red-900 mt-2 break-all"
            >
              <ExternalLink className="h-3 w-3 flex-shrink-0" />
              <span className="break-all">{indexErrorUrl}</span>
            </a>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0 flex-shrink-0"
            onClick={() => setIndexErrorUrl(null)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      <div className="space-y-6">
        {/* Create New Product */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" />
              Yeni Ürün Ekle
            </CardTitle>
          </CardHeader>
          <CardContent>
            {error && (
              <Alert variant="destructive" className="mb-4">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {success && (
              <Alert className="bg-green-50 border-green-200 mb-4">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <AlertDescription className="text-green-800">{success}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              {/* Product Name */}
              <div className="space-y-2">
                <Label htmlFor="productName">
                  Ürün Adı <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="productName"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Örn: T-Shirt Model A"
                  disabled={submitting}
                  required
                />
              </div>

              {/* Components */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>
                    Bileşenler (BOM) <span className="text-destructive">*</span>
                  </Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addComponent}
                    disabled={submitting}
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Bileşen Ekle
                  </Button>
                </div>

                <div className="space-y-3">
                  {components.map((comp, index) => (
                    <div key={index} className="p-4 border rounded-lg space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-muted-foreground">
                          Bileşen {index + 1}
                        </span>
                        {components.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeComponent(index)}
                            disabled={submitting}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {/* Material Selection */}
                        <div className="space-y-2">
                          <Label htmlFor={`material-${index}`}>
                            Malzeme <span className="text-destructive">*</span>
                          </Label>
                          <select
                            id={`material-${index}`}
                            className="w-full p-2 border rounded-md"
                            value={comp.materialId}
                            onChange={(e) => updateComponent(index, 'materialId', e.target.value)}
                            disabled={submitting}
                            required
                          >
                            <option value="">Seçiniz...</option>
                            {materials.map((mat) => (
                              <option key={mat.id} value={mat.id}>
                                {mat.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Grams per Piece */}
                        <div className="space-y-2">
                          <Label htmlFor={`grams-${index}`}>
                            Gram/Adet <span className="text-destructive">*</span>
                          </Label>
                          <Input
                            id={`grams-${index}`}
                            type="number"
                            step="0.001"
                            min="0"
                            value={comp.gramsPerPiece || ''}
                            onChange={(e) => updateComponent(index, 'gramsPerPiece', parseFloat(e.target.value) || 0)}
                            placeholder="0.000"
                            disabled={submitting}
                            required
                          />
                        </div>

                        {/* Waste Percentage */}
                        <div className="space-y-2">
                          <Label htmlFor={`waste-${index}`}>
                            Fire % <span className="text-destructive">*</span>
                          </Label>
                          <Input
                            id={`waste-${index}`}
                            type="number"
                            step="0.1"
                            min="0"
                            max="100"
                            value={comp.wastePct || ''}
                            onChange={(e) => updateComponent(index, 'wastePct', parseFloat(e.target.value) || 0)}
                            placeholder="0.0"
                            disabled={submitting}
                            required
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <Button type="submit" disabled={submitting || materials.length === 0}>
                <Plus className="h-4 w-4 mr-2" />
                {submitting ? 'Ekleniyor...' : 'Ürün Ekle'}
              </Button>

              {materials.length === 0 && (
                <p className="text-sm text-destructive">
                  Önce malzeme eklemelisiniz.{' '}
                  <Link href="/materials" className="underline">
                    Malzemeler sayfasına git
                  </Link>
                </p>
              )}
            </form>
          </CardContent>
        </Card>

        {/* Edit Product Modal */}
        {editingProduct && (
          <Card className="border-2 border-primary">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Edit2 className="h-5 w-5" />
                  Ürün Düzenle
                </CardTitle>
                <Button variant="ghost" size="sm" onClick={handleCancelEdit} disabled={editSubmitting}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {error && (
                <Alert variant="destructive" className="mb-4">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {success && (
                <Alert className="bg-green-50 border-green-200 mb-4">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-800">{success}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleUpdate} className="space-y-4">
                {/* Product Name */}
                <div className="space-y-2">
                  <Label htmlFor="editProductName">
                    Ürün Adı <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="editProductName"
                    value={editProductName}
                    onChange={(e) => setEditProductName(e.target.value)}
                    placeholder="Örn: T-Shirt Model A"
                    disabled={editSubmitting}
                    required
                  />
                </div>

                {/* Components */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label>
                      Bileşenler (BOM) <span className="text-destructive">*</span>
                    </Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addEditComponent}
                      disabled={editSubmitting}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      Bileşen Ekle
                    </Button>
                  </div>

                  <div className="space-y-3">
                    {editComponents.map((comp, index) => (
                      <div key={index} className="p-4 border rounded-lg space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-muted-foreground">
                            Bileşen {index + 1}
                          </span>
                          {editComponents.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => removeEditComponent(index)}
                              disabled={editSubmitting}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {/* Material Selection */}
                          <div className="space-y-2">
                            <Label htmlFor={`edit-material-${index}`}>
                              Malzeme <span className="text-destructive">*</span>
                            </Label>
                            <select
                              id={`edit-material-${index}`}
                              className="w-full p-2 border rounded-md"
                              value={comp.materialId}
                              onChange={(e) => updateEditComponent(index, 'materialId', e.target.value)}
                              disabled={editSubmitting}
                              required
                            >
                              <option value="">Seçiniz...</option>
                              {materials.map((mat) => (
                                <option key={mat.id} value={mat.id}>
                                  {mat.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Grams per Piece */}
                          <div className="space-y-2">
                            <Label htmlFor={`edit-grams-${index}`}>
                              Gram/Adet <span className="text-destructive">*</span>
                            </Label>
                            <Input
                              id={`edit-grams-${index}`}
                              type="number"
                              step="0.001"
                              min="0"
                              value={comp.gramsPerPiece || ''}
                              onChange={(e) => updateEditComponent(index, 'gramsPerPiece', parseFloat(e.target.value) || 0)}
                              placeholder="0.000"
                              disabled={editSubmitting}
                              required
                            />
                          </div>

                          {/* Waste Percentage */}
                          <div className="space-y-2">
                            <Label htmlFor={`edit-waste-${index}`}>
                              Fire % <span className="text-destructive">*</span>
                            </Label>
                            <Input
                              id={`edit-waste-${index}`}
                              type="number"
                              step="0.1"
                              min="0"
                              max="100"
                              value={comp.wastePct || ''}
                              onChange={(e) => updateEditComponent(index, 'wastePct', parseFloat(e.target.value) || 0)}
                              placeholder="0.0"
                              disabled={editSubmitting}
                              required
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button type="submit" disabled={editSubmitting || materials.length === 0}>
                    <CheckCircle className="h-4 w-4 mr-2" />
                    {editSubmitting ? 'Güncelleniyor...' : 'Güncelle'}
                  </Button>
                  <Button type="button" variant="outline" onClick={handleCancelEdit} disabled={editSubmitting}>
                    İptal
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Products List */}
        <Card>
          <CardHeader>
            <CardTitle>Mevcut Ürünler ({products.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {productsLoading ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">Ürünler yükleniyor...</p>
              </div>
            ) : products.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground mb-2">Henüz ürün eklenmemiş.</p>
                <p className="text-sm text-muted-foreground">
                  Yukarıdaki formu kullanarak ilk ürününüzü ekleyin.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {products.map((product) => (
                  <div key={product.id} className="p-4 border rounded-lg">
                    <div className="flex items-start justify-between mb-3">
                      <h3 className="font-semibold text-lg">{product.name}</h3>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(product)}
                        >
                          <Edit2 className="h-4 w-4 text-primary" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(product.id, product.name)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-sm font-medium text-muted-foreground">Bileşenler:</p>
                      <div className="space-y-2">
                        {product.components.map((comp, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between text-sm bg-muted/50 p-2 rounded"
                          >
                            <span className="font-medium">
                              {getMaterialLabel(comp.materialId)}
                            </span>
                            <div className="flex gap-4 text-muted-foreground">
                              <span>{comp.gramsPerPiece.toFixed(3)} g/adet</span>
                              <span>{comp.wastePct.toFixed(1)}% fire</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Instructions */}
        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="pt-6">
            <h3 className="font-semibold mb-2">Nasıl Kullanılır?</h3>
            <ul className="text-sm space-y-1 text-muted-foreground">
              <li>• Her ürün bir veya daha fazla malzemeden oluşur</li>
              <li>• Gram/adet: Tek bir ürün için gereken malzeme miktarı</li>
              <li>• Fire %: Üretim sırasında beklenen kayıp oranı</li>
              <li>• Ürünler kesim işlemlerinde kullanılır</li>
              <li>• Ürünü silmek için çöp kutusu ikonuna tıklayın</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
