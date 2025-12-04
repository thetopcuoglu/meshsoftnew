'use client';

import { useState, useEffect } from 'react';
import {
  subscribeProducts,
  createCutBatch,
  createTransaction
} from '@/lib/repositories/firestore-repository';
import { recomputeFabricTotals } from '@/lib/services/totals-recomputation';
import {
  maxPiecesFromRemaining,
  planCutByProduct,
  type MaxPiecesResult,
  type CutPlan,
} from '@/lib/math-bridge';
import type { Pantone, Product, CutBatchMaterial } from '@/lib/types';
import { getMaterialLabel } from '@/lib/types';
import { Card, CardHeader, CardTitle, CardContent } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Alert, AlertDescription, AlertTitle } from './ui/alert';
import { Badge } from './ui/badge';
import { Scissors, AlertTriangle, CheckCircle } from 'lucide-react';
import { CutConfirmationModal, type CutConfirmResult } from './CutConfirmationModal';

interface CutByProductProps {
  pantone: Pantone;
  onCutComplete: () => void; // Callback for when cut is complete (optional)
}

export function CutByProduct({ pantone }: CutByProductProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [maxPieces, setMaxPieces] = useState<MaxPiecesResult | null>(null);
  const [quantity, setQuantity] = useState<string>('');
  const [cutPlan, setCutPlan] = useState<CutPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');

  useEffect(() => {
    // Subscribe to products from Firestore
    const unsubscribe = subscribeProducts(setProducts);
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (selectedProduct) {
      computeMaxPieces();
      if (quantity) {
        computeCutPlan();
      }
    } else {
      setMaxPieces(null);
      setCutPlan(null);
    }
  }, [selectedProduct, pantone]);

  useEffect(() => {
    if (quantity && selectedProduct) {
      computeCutPlan();
    } else {
      setCutPlan(null);
    }
  }, [quantity]);


  function computeMaxPieces() {
    if (!selectedProduct) return;

    setError(null);
    const result = maxPiecesFromRemaining(pantone, selectedProduct);

    if ('error' in result) {
      setError(result.error);
      setMaxPieces(null);
    } else {
      setMaxPieces(result);
    }
  }

  function computeCutPlan() {
    if (!selectedProduct || !quantity) return;

    setError(null);
    const qty = parseInt(quantity, 10);

    if (isNaN(qty) || qty <= 0) {
      setCutPlan(null);
      return;
    }

    const result = planCutByProduct(pantone, selectedProduct, qty);

    if ('error' in result) {
      setError(result.error);
      setCutPlan(null);
    } else {
      setCutPlan(result);
    }
  }

  async function handleCutConfirm(result: CutConfirmResult) {
    if (!selectedProduct || !cutPlan) return;

    setShowConfirm(false);
    setSubmitting(true);
    setError(null);

    const { overrides, bottleneck } = result;

    try {
      // Create cut batch record first
      const batchMaterials: CutBatchMaterial[] = overrides.map((override) => ({
        materialId: override.materialType,
        kgApplied: Math.round(override.editableRequiredKg * 1000) / 1000,
        kgAuto: override.autoRequiredKg,
        remainingBefore: override.remainingKg,
        remainingAfter: Math.max(override.delta, 0),
      }));

      const batchId = await createCutBatch({
        pantoneId: pantone.id,
        productId: selectedProduct.id,
        productName: selectedProduct.name,
        qtyRequested: cutPlan.totalPiecesRequested,
        bottleneck,
        perMaterial: batchMaterials,
        isDeleted: false,
      });

      // Create KESILEN transactions for each material using edited values
      // Round to 3 decimals using half-up strategy
      for (const override of overrides) {
        const roundedKg = Math.round(override.editableRequiredKg * 1000) / 1000;

        await createTransaction({
          fabricId: pantone.id,
          materialType: override.materialType,
          type: 'KESILEN',
          kg: roundedKg,
          date: new Date(),
          batchId,
          pieces: override.impliedPieces,
          productId: selectedProduct.id,
          productName: selectedProduct.name,
        });
      }

      // Recompute fabric totals
      await recomputeFabricTotals(pantone.id);

      // Show success message
      setSuccess('Kesim işlemi başarıyla tamamlandı');
      setTimeout(() => setSuccess(''), 3000);

      // Reset form
      setQuantity('');
      setCutPlan(null);
      setSelectedProduct(null);
    } catch (err: any) {
      setError(err.message || 'Kesim işlemi başarısız oldu');
    } finally {
      setSubmitting(false);
    }
  }

  const hasExceeds = cutPlan?.perMaterial.some((m) => m.exceeds);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Scissors className="h-5 w-5" />
            <CardTitle>Ürüne Göre Kesim</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Error Alert */}
          {error && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Success Alert */}
          {success && (
            <Alert className="bg-green-50 border-green-200">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800">{success}</AlertDescription>
            </Alert>
          )}

          {/* Product Selection */}
          <div className="space-y-2">
            <Label htmlFor="product">Ürün Seçin</Label>
            <select
              id="product"
              value={selectedProduct?.id || ''}
              onChange={(e) => {
                const product = products.find((p) => p.id === e.target.value);
                setSelectedProduct(product || null);
                setQuantity('');
              }}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Ürün seçin...</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </select>
          </div>

          {/* Max Capacity */}
          {maxPieces && selectedProduct && (
            <div className="bg-muted p-4 rounded-lg space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Maksimum Kapasite</p>
                  <p className="text-2xl font-bold text-success">
                    {maxPieces.pieces} adet
                  </p>
                </div>
                <Badge variant="outline" className="text-xs">
                  Darboğaz: {getMaterialLabel(maxPieces.bottleneck)}
                </Badge>
              </div>

              {/* Breakdown */}
              <div className="space-y-1">
                {maxPieces.breakdown.map((bd) => (
                  <div
                    key={bd.materialType}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-muted-foreground">
                      {getMaterialLabel(bd.materialType)}:
                    </span>
                    <span
                      className={
                        bd.materialType === maxPieces.bottleneck
                          ? 'font-semibold text-warning'
                          : ''
                      }
                    >
                      {bd.pieces} adet ({bd.availableKg.toFixed(2)} kg kalan)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quantity Input */}
          {selectedProduct && (
            <div className="space-y-2">
              <Label htmlFor="quantity">Hedef Miktar (adet)</Label>
              <Input
                id="quantity"
                type="number"
                min="1"
                placeholder="Örn: 150"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
          )}

          {/* Cut Plan Table */}
          {cutPlan && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold">Kesim Planı</h4>
                <Badge variant={hasExceeds ? 'destructive' : 'secondary'}>
                  {cutPlan.totalPiecesRequested} adet
                </Badge>
              </div>

              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="text-left p-2 font-medium">Malzeme</th>
                      <th className="text-right p-2 font-medium">Kalan (kg)</th>
                      <th className="text-right p-2 font-medium">Gerekli (kg)</th>
                      <th className="text-right p-2 font-medium">Fark (kg)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cutPlan.perMaterial.map((req) => (
                      <tr
                        key={req.materialType}
                        className={
                          req.exceeds ? 'bg-destructive/10' : ''
                        }
                      >
                        <td className="p-2">
                          {getMaterialLabel(req.materialType)}
                          {req.materialType === cutPlan.bottleneck && (
                            <Badge variant="outline" className="ml-2 text-xs">
                              Darboğaz
                            </Badge>
                          )}
                        </td>
                        <td className="text-right p-2">
                          {req.remainingKg.toFixed(3)}
                        </td>
                        <td className="text-right p-2 font-semibold">
                          {req.requiredKg.toFixed(3)}
                        </td>
                        <td
                          className={`text-right p-2 font-semibold ${
                            req.exceeds ? 'text-destructive' : 'text-success'
                          }`}
                        >
                          {req.exceeds && (
                            <AlertTriangle className="inline h-3 w-3 mr-1" />
                          )}
                          {(req.remainingKg - req.requiredKg).toFixed(3)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {hasExceeds && (
                <Alert variant="warning">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>Uyarı</AlertTitle>
                  <AlertDescription>
                    Bazı malzemeler için gerekli miktar kalan stoktan fazla. İşlem
                    yine de devam edebilir ancak eksik stok olacaktır.
                  </AlertDescription>
                </Alert>
              )}

              <Button
                onClick={() => setShowConfirm(true)}
                className="w-full"
                size="lg"
                disabled={submitting}
              >
                <Scissors className="mr-2 h-4 w-4" />
                {submitting ? 'İşleniyor...' : 'Kesim Yap'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Confirm Modal - Editable Grid */}
      {showConfirm && cutPlan && selectedProduct && (
        <CutConfirmationModal
          pantone={pantone}
          product={selectedProduct}
          cutPlan={cutPlan}
          onConfirm={handleCutConfirm}
          onCancel={() => setShowConfirm(false)}
        />
      )}
    </div>
  );
}
