'use client';

import { useState, useEffect } from 'react';
import type { Pantone, Product, MaterialType } from '@/lib/types';
import { getMaterialLabel } from '@/lib/types';
import type { CutPlan } from '@/lib/math-bridge';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Alert, AlertDescription } from './ui/alert';
import { Badge } from './ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from './ui/card';
import { AlertTriangle, Lock, Unlock, RotateCcw, ArrowRight } from 'lucide-react';

export interface MaterialOverride {
  materialType: MaterialType;
  remainingKg: number;
  autoRequiredKg: number;
  editableRequiredKg: number;
  delta: number;
  exceeds: boolean;
  impliedPieces: number;
}

export interface CutConfirmResult {
  overrides: MaterialOverride[];
  bottleneck: MaterialType;
}

interface CutConfirmationModalProps {
  pantone: Pantone;
  product: Product;
  cutPlan: CutPlan;
  onConfirm: (result: CutConfirmResult) => void;
  onCancel: () => void;
}

export function CutConfirmationModal({
  pantone: _pantone, // Reserved for future validation
  product,
  cutPlan,
  onConfirm,
  onCancel,
}: CutConfirmationModalProps) {
  const [overrides, setOverrides] = useState<MaterialOverride[]>([]);
  const [locked, setLocked] = useState(false);
  const [newBottleneck, setNewBottleneck] = useState<MaterialType>(cutPlan.bottleneck);

  // Lock body scroll and reset margins when modal is open
  useEffect(() => {
    document.body.classList.add('modal-open');
    return () => {
      document.body.classList.remove('modal-open');
    };
  }, []);

  // Initialize overrides from cutPlan
  useEffect(() => {
    const initialOverrides: MaterialOverride[] = cutPlan.perMaterial.map((req) => {
      // Find the component for this material to calculate implied pieces
      const component = product.components.find(
        (c) => c.materialId === req.materialType
      );

      const impliedPieces = component
        ? calculateImpliedPieces(req.requiredKg, component.gramsPerPiece, component.wastePct)
        : 0;

      return {
        materialType: req.materialType,
        remainingKg: req.remainingKg,
        autoRequiredKg: req.requiredKg,
        editableRequiredKg: req.requiredKg,
        delta: req.remainingKg - req.requiredKg,
        exceeds: req.exceeds,
        impliedPieces,
      };
    });

    setOverrides(initialOverrides);
    setNewBottleneck(cutPlan.bottleneck);
  }, [cutPlan, product]);

  /**
   * Calculate implied pieces from required kg
   * Formula: pieces = round((requiredKg * 1000 * (1 - wastePct/100)) / gramsPerPiece)
   * Using round instead of floor to ensure exact quantity match
   */
  function calculateImpliedPieces(
    requiredKg: number,
    gramsPerPiece: number,
    wastePct: number
  ): number {
    const availableGrams = requiredKg * 1000;
    const wasteMultiplier = 1 - wastePct / 100;
    const usableGrams = availableGrams * wasteMultiplier;
    return Math.round(usableGrams / gramsPerPiece);
  }

  /**
   * Update a single material's required kg
   */
  function handleRequiredKgChange(materialType: MaterialType, value: string) {
    if (locked) return;

    const numValue = parseFloat(value);
    if (isNaN(numValue) || numValue < 0) return;

    // Round to 3 decimals
    const rounded = Math.round(numValue * 1000) / 1000;

    setOverrides((prev) =>
      prev.map((override) => {
        if (override.materialType !== materialType) return override;

        // Find component for this material
        const component = product.components.find(
          (c) => c.materialId === materialType
        );

        const impliedPieces = component
          ? calculateImpliedPieces(rounded, component.gramsPerPiece, component.wastePct)
          : 0;

        const delta = override.remainingKg - rounded;
        const exceeds = rounded > override.remainingKg;

        return {
          ...override,
          editableRequiredKg: rounded,
          delta,
          exceeds,
          impliedPieces,
        };
      })
    );

    // Recalculate bottleneck
    recalculateBottleneck();
  }

  /**
   * Recalculate bottleneck based on current overrides
   */
  function recalculateBottleneck() {
    // Use setTimeout to ensure state update completes first
    setTimeout(() => {
      setOverrides((currentOverrides) => {
        let minImpliedPieces = Infinity;
        let bottleneck = currentOverrides[0]?.materialType || cutPlan.bottleneck;

        for (const override of currentOverrides) {
          if (override.impliedPieces < minImpliedPieces) {
            minImpliedPieces = override.impliedPieces;
            bottleneck = override.materialType;
          }
        }

        setNewBottleneck(bottleneck);
        return currentOverrides;
      });
    }, 0);
  }

  /**
   * Reset a single material to auto value
   */
  function handleResetToAuto(materialType: MaterialType) {
    if (locked) return;

    setOverrides((prev) =>
      prev.map((override) => {
        if (override.materialType !== materialType) return override;

        const component = product.components.find(
          (c) => c.materialId === materialType
        );

        const impliedPieces = component
          ? calculateImpliedPieces(
              override.autoRequiredKg,
              component.gramsPerPiece,
              component.wastePct
            )
          : 0;

        return {
          ...override,
          editableRequiredKg: override.autoRequiredKg,
          delta: override.remainingKg - override.autoRequiredKg,
          exceeds: override.autoRequiredKg > override.remainingKg,
          impliedPieces,
        };
      })
    );

    recalculateBottleneck();
  }

  /**
   * Reset all materials to auto values
   */
  function handleResetAll() {
    if (locked) return;

    setOverrides((prev) =>
      prev.map((override) => {
        const component = product.components.find(
          (c) => c.materialId === override.materialType
        );

        const impliedPieces = component
          ? calculateImpliedPieces(
              override.autoRequiredKg,
              component.gramsPerPiece,
              component.wastePct
            )
          : 0;

        return {
          ...override,
          editableRequiredKg: override.autoRequiredKg,
          delta: override.remainingKg - override.autoRequiredKg,
          exceeds: override.autoRequiredKg > override.remainingKg,
          impliedPieces,
        };
      })
    );

    setNewBottleneck(cutPlan.bottleneck);
  }

  /**
   * Handle input step adjustments (arrow keys)
   */
  function handleStepAdjust(materialType: MaterialType, direction: 'up' | 'down') {
    if (locked) return;

    setOverrides((prev) =>
      prev.map((override) => {
        if (override.materialType !== materialType) return override;

        const step = 0.01; // 10 grams
        const newValue =
          direction === 'up'
            ? override.editableRequiredKg + step
            : Math.max(0, override.editableRequiredKg - step);

        const rounded = Math.round(newValue * 1000) / 1000;

        const component = product.components.find(
          (c) => c.materialId === materialType
        );

        const impliedPieces = component
          ? calculateImpliedPieces(rounded, component.gramsPerPiece, component.wastePct)
          : 0;

        const delta = override.remainingKg - rounded;
        const exceeds = rounded > override.remainingKg;

        return {
          ...override,
          editableRequiredKg: rounded,
          delta,
          exceeds,
          impliedPieces,
        };
      })
    );

    recalculateBottleneck();
  }

  const hasAnyExceeds = overrides.some((o) => o.exceeds);
  const hasAnyEdits = overrides.some((o) => o.editableRequiredKg !== o.autoRequiredKg);

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 min-h-screen flex items-center justify-center p-4 md:p-6 mt-0">
      <Card className="w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl border-2 overflow-hidden">
        {/* Sticky Header */}
        <CardHeader className="shrink-0 bg-gradient-to-r from-blue-50 to-indigo-50 border-b-2 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl font-bold text-gray-900 mb-1">
                Kesim Onayı
              </CardTitle>
              <p className="text-sm text-gray-600">Manuel malzeme ayarlarını kontrol edin</p>
            </div>
            <div className="flex items-center gap-2">
              {hasAnyEdits && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleResetAll}
                  disabled={locked}
                  className="bg-white hover:bg-gray-50"
                >
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Tümünü Sıfırla
                </Button>
              )}
              <Button
                variant={locked ? "default" : "outline"}
                size="sm"
                onClick={() => setLocked(!locked)}
                className={locked ? "bg-gray-600 hover:bg-gray-700" : "bg-white hover:bg-gray-50"}
              >
                {locked ? (
                  <>
                    <Lock className="h-4 w-4 mr-2" />
                    Kilitli
                  </>
                ) : (
                  <>
                    <Unlock className="h-4 w-4 mr-2" />
                    Kilitsiz
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
        
        {/* Scrollable Content */}
        <CardContent className="flex-1 overflow-y-auto p-6 space-y-5 min-h-0">
          {/* Product Info */}
          <div className="bg-gradient-to-r from-indigo-500 to-blue-600 text-white p-4 rounded-lg shadow-md shrink-0">
            <div className="flex items-center justify-between">
              <div className="min-w-0 flex-1 pr-4">
                <p className="text-xs font-medium opacity-90 mb-1">ÜRÜN</p>
                <p className="text-lg font-bold truncate">{product.name}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-xs font-medium opacity-90 mb-1">İSTENEN MİKTAR</p>
                <p className="text-2xl font-bold">{cutPlan.totalPiecesRequested} adet</p>
              </div>
            </div>
          </div>

          {/* Warning for exceeds */}
          {hasAnyExceeds && (
            <Alert variant="destructive" className="border-2 border-red-300 bg-red-50 shrink-0">
              <AlertTriangle className="h-5 w-5 text-red-600 shrink-0" />
              <AlertDescription className="text-red-800 font-medium min-w-0">
                <span className="block truncate">Bazı malzemeler için girilen miktar kalanı aşıyor. Yine de devam edebilirsiniz.</span>
              </AlertDescription>
            </Alert>
          )}

          {/* Editable Grid */}
          <div className="border-2 rounded-lg overflow-hidden shadow-sm min-w-0">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse table-fixed">
                <colgroup>
                  <col className="w-[18%]" />
                  <col className="w-[12%]" />
                  <col className="w-[12%]" />
                  <col className="w-[20%]" />
                  <col className="w-[12%]" />
                  <col className="w-[12%]" />
                  <col className="w-[14%]" />
                </colgroup>
                <thead>
                  <tr className="bg-gradient-to-r from-gray-800 to-gray-900 text-white">
                    <th className="text-left py-4 px-3 text-sm font-semibold">Malzeme</th>
                    <th className="text-right py-4 px-3 text-sm font-semibold">
                      Kalan (kg)
                    </th>
                    <th className="text-right py-4 px-3 text-sm font-semibold">
                      Oto İhtiyaç (kg)
                    </th>
                    <th className="text-center py-4 px-3 text-sm font-semibold">
                      Manuel İhtiyaç (kg)
                    </th>
                    <th className="text-right py-4 px-3 text-sm font-semibold">
                      Delta (kg)
                    </th>
                    <th className="text-center py-4 px-3 text-sm font-semibold">
                      Üretilecek Adet
                    </th>
                    <th className="text-center py-4 px-3 text-sm font-semibold">
                      İşlem
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {overrides.map((override, index) => {
                    const isBottleneck = override.materialType === newBottleneck;
                    const isDirty = override.editableRequiredKg !== override.autoRequiredKg;

                    return (
                      <tr
                        key={override.materialType}
                        className={`border-b transition-colors ${
                          override.exceeds
                            ? 'bg-red-50 hover:bg-red-100'
                            : isDirty
                            ? 'bg-amber-50 hover:bg-amber-100'
                            : index % 2 === 0
                            ? 'bg-white hover:bg-gray-50'
                            : 'bg-gray-50/50 hover:bg-gray-100'
                        }`}
                      >
                        {/* Material */}
                        <td className="py-4 px-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-semibold text-gray-900 truncate">
                              {getMaterialLabel(override.materialType)}
                            </span>
                            {isBottleneck && (
                              <Badge className="bg-orange-500 text-white border-0 text-xs font-semibold px-2 py-0.5 shrink-0">
                                Darboğaz
                              </Badge>
                            )}
                          </div>
                        </td>

                        {/* Remaining */}
                        <td className="text-right py-4 px-3">
                          <span className="font-mono text-gray-700 font-medium">
                            {override.remainingKg.toFixed(3)}
                          </span>
                        </td>

                        {/* Auto Required */}
                        <td className="text-right py-4 px-3">
                          <span className="font-mono text-gray-500">
                            {override.autoRequiredKg.toFixed(3)}
                          </span>
                        </td>

                        {/* Editable Required */}
                        <td className="py-4 px-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-9 w-9 p-0 border-2 hover:bg-gray-100 disabled:opacity-50 shrink-0"
                              onClick={() =>
                                handleStepAdjust(override.materialType, 'down')
                              }
                              disabled={locked || override.editableRequiredKg <= 0}
                            >
                              <span className="text-lg font-bold">−</span>
                            </Button>
                            <Input
                              type="number"
                              step="0.001"
                              min="0"
                              value={override.editableRequiredKg.toFixed(3)}
                              onChange={(e) =>
                                handleRequiredKgChange(
                                  override.materialType,
                                  e.target.value
                                )
                              }
                              disabled={locked}
                              className={`w-full max-w-[120px] text-right font-mono text-base border-2 ${
                                isDirty 
                                  ? 'border-amber-400 bg-amber-50 font-bold text-amber-900' 
                                  : 'border-gray-300 focus:border-blue-500'
                              } ${locked ? 'opacity-60 cursor-not-allowed' : ''}`}
                            />
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-9 w-9 p-0 border-2 hover:bg-gray-100 disabled:opacity-50 shrink-0"
                              onClick={() =>
                                handleStepAdjust(override.materialType, 'up')
                              }
                              disabled={locked}
                            >
                              <span className="text-lg font-bold">+</span>
                            </Button>
                          </div>
                        </td>

                        {/* Delta */}
                        <td className="text-right py-4 px-3">
                          <div className="flex flex-col items-end min-w-0">
                            <span
                              className={`font-mono font-semibold text-base ${
                                override.exceeds
                                  ? 'text-red-600'
                                  : override.delta < 0.1
                                  ? 'text-orange-600'
                                  : 'text-green-600'
                              }`}
                            >
                              {override.delta >= 0 ? '+' : ''}
                              {override.delta.toFixed(3)}
                            </span>
                            {override.exceeds && (
                              <span className="text-xs text-red-600 font-medium mt-0.5 truncate w-full text-right">
                                Kalanı aşıyor
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Implied Pieces */}
                        <td className="text-center py-4 px-3">
                          <span
                            className={`font-mono text-lg font-bold inline-block ${
                              isBottleneck 
                                ? 'text-orange-600 bg-orange-50 px-3 py-1 rounded-md' 
                                : 'text-gray-700'
                            }`}
                          >
                            {override.impliedPieces}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="text-center py-4 px-3">
                          {isDirty && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleResetToAuto(override.materialType)}
                              disabled={locked}
                              className="h-9 text-amber-700 hover:text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                            >
                              <RotateCcw className="h-4 w-4 mr-1.5" />
                              <span className="hidden sm:inline">Sıfırla</span>
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bottleneck Info */}
          <div className="bg-gradient-to-r from-orange-50 to-amber-50 border-2 border-orange-200 p-4 rounded-lg shadow-sm shrink-0 min-w-0">
            <div className="flex items-start gap-3 min-w-0">
              <div className="bg-orange-500 rounded-full p-2 mt-0.5 shrink-0">
                <AlertTriangle className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-gray-900 mb-1 min-w-0">
                  <span className="truncate block">Darboğaz Malzeme: <span className="text-orange-600">{getMaterialLabel(newBottleneck)}</span></span>
                </p>
                <p className="text-xs text-gray-600 leading-relaxed">
                  Bu malzeme en az adet üretebilen malzemedir. Diğer malzemelerin
                  ihtiyacını azaltarak farklı bir darboğaz elde edebilirsiniz.
                </p>
              </div>
            </div>
          </div>
        </CardContent>

        {/* Sticky Footer */}
        <div className="shrink-0 border-t-2 bg-white/90 backdrop-blur-sm px-6 py-4">
          <div className="flex items-center justify-end gap-3">
            <Button 
              variant="outline" 
              onClick={onCancel}
              className="px-6 h-11 border-2 hover:bg-gray-100"
            >
              İptal
            </Button>
            <Button 
              onClick={() => onConfirm({ overrides, bottleneck: newBottleneck })}
              className="px-8 h-11 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold shadow-lg hover:shadow-xl transition-all"
            >
              <ArrowRight className="h-5 w-5 mr-2" />
              Kesimi Onayla
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
