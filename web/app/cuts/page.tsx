'use client';

import { useEffect, useState, useMemo, useDeferredValue, useCallback } from 'react';
import Link from 'next/link';
import type { CutBatch, Pantone, Product } from '@/lib/types';
import { getMaterialLabel } from '@/lib/types';
import { subscribeAllCutBatches, subscribeFabrics, subscribeProducts } from '@/lib/repositories/firestore-repository';
import { initializeFirebase } from '@/lib/firebase';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, Scissors, Filter } from 'lucide-react';

export default function CutsHistoryPage() {
  const [cutBatches, setCutBatches] = useState<CutBatch[]>([]);
  const [pantones, setPantones] = useState<Pantone[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPantoneId, setSelectedPantoneId] = useState<string>('');
  const [selectedProductId, setSelectedProductId] = useState<string>('');

  // Use deferred values for better input responsiveness
  const deferredSearchTerm = useDeferredValue(searchTerm);
  const deferredPantoneId = useDeferredValue(selectedPantoneId);
  const deferredProductId = useDeferredValue(selectedProductId);

  useEffect(() => {
    // Initialize Firebase
    initializeFirebase();

    // Subscribe to all cut batches
    const unsubBatches = subscribeAllCutBatches(
      (batches) => {
        setCutBatches(batches);
        setLoading(false);
      },
      (error) => {
        console.error('Error loading cut batches:', error);
        setLoading(false);
      }
    );

    // Subscribe to fabrics (pantones)
    const unsubFabrics = subscribeFabrics((fabrics) => {
      setPantones(fabrics);
    });

    // Subscribe to products
    const unsubProducts = subscribeProducts((prods) => {
      setProducts(prods);
    });

    return () => {
      unsubBatches();
      unsubFabrics();
      unsubProducts();
    };
  }, []);

  // Memoize pantone map for faster lookups
  const pantoneMap = useMemo(() => {
    const map = new Map<string, Pantone>();
    pantones.forEach(p => map.set(p.id, p));
    return map;
  }, [pantones]);

  // Memoize filtered batches for performance with deferred values
  const filteredBatches = useMemo(() => {
    return cutBatches.filter((batch) => {
      // Pantone filter
      if (deferredPantoneId && batch.pantoneId !== deferredPantoneId) {
        return false;
      }

      // Product filter
      if (deferredProductId && batch.productId !== deferredProductId) {
        return false;
      }

      // Search filter (product name, pantone code)
      if (deferredSearchTerm.trim()) {
        const searchLower = deferredSearchTerm.toLowerCase();
        const pantone = pantoneMap.get(batch.pantoneId);
        const pantoneCode = pantone?.metadata.pantoneCode.toLowerCase() || '';
        const pantoneName = pantone?.metadata.name?.toLowerCase() || '';
        const productName = batch.productName.toLowerCase();
        
        if (
          !productName.includes(searchLower) &&
          !pantoneCode.includes(searchLower) &&
          !pantoneName.includes(searchLower)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [cutBatches, deferredPantoneId, deferredProductId, deferredSearchTerm, pantoneMap]);

  // Helper function for pantone lookup
  const getPantoneInfo = useCallback((pantoneId: string): Pantone | undefined => {
    return pantoneMap.get(pantoneId);
  }, [pantoneMap]);

  // Memoize filter handlers
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
  }, []);

  const handlePantoneChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedPantoneId(e.target.value);
  }, []);

  const handleProductChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedProductId(e.target.value);
  }, []);

  const handleClearFilters = useCallback(() => {
    setSelectedPantoneId('');
    setSelectedProductId('');
    setSearchTerm('');
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <p className="text-muted-foreground">Yükleniyor...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3 sm:gap-4">
        <Scissors className="h-6 w-6 sm:h-8 sm:w-8 text-primary flex-shrink-0" />
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Geçmiş Kesimler</h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            Tüm kesim işlemlerinin geçmişi ve detayları
          </p>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filtreleme
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Ürün veya Pantone ara..."
                value={searchTerm}
                onChange={handleSearchChange}
                className="pl-10"
              />
            </div>

            {/* Pantone Filter */}
            <select
              value={selectedPantoneId}
              onChange={handlePantoneChange}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Tüm Pantoneler</option>
              {pantones.map((pantone) => (
                <option key={pantone.id} value={pantone.id}>
                  {pantone.metadata.pantoneCode} {pantone.metadata.name ? `- ${pantone.metadata.name}` : ''}
                </option>
              ))}
            </select>

            {/* Product Filter */}
            <select
              value={selectedProductId}
              onChange={handleProductChange}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Tüm Ürünler</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </select>

            {/* Clear Filters */}
            {(selectedPantoneId || selectedProductId || searchTerm) && (
              <Button
                variant="outline"
                onClick={handleClearFilters}
                className="w-full"
              >
                Filtreleri Temizle
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Results Count */}
      <div className="text-sm text-muted-foreground">
        {filteredBatches.length === 0 ? (
          <span>Sonuç bulunamadı</span>
        ) : (
          <span>
            {filteredBatches.length} kesim işlemi bulundu
          </span>
        )}
      </div>

      {/* Cut Batches List */}
      {filteredBatches.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Scissors className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">
              {cutBatches.length === 0
                ? 'Henüz kesim işlemi yapılmamış.'
                : 'Filtre kriterlerine uygun kesim bulunamadı.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredBatches.map((batch) => {
            const pantone = getPantoneInfo(batch.pantoneId);

            return (
              <Card key={batch.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="space-y-6">
                    {/* Header Row */}
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <h3 className="text-xl font-bold leading-tight break-words m-0">{batch.productName}</h3>
                          {pantone && (
                            <Link href={`/pantone/${batch.pantoneId}`} prefetch={true} className="flex-shrink-0">
                              <Badge variant="outline" className="cursor-pointer hover:bg-accent whitespace-nowrap leading-none m-0 align-middle">
                                {pantone.metadata.pantoneCode}
                                {pantone.metadata.name && ` - ${pantone.metadata.name}`}
                              </Badge>
                            </Link>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground leading-normal m-0">
                          {new Date(batch.createdAt).toLocaleString('tr-TR', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                      <div className="flex flex-row sm:flex-col items-start sm:items-end gap-2 flex-shrink-0">
                        <Badge variant="secondary" className="text-sm whitespace-nowrap leading-none m-0">
                          {batch.qtyRequested} adet
                        </Badge>
                        <Badge variant="outline" className="text-xs whitespace-nowrap leading-none m-0">
                          Darboğaz: {getMaterialLabel(batch.bottleneck)}
                        </Badge>
                      </div>
                    </div>

                    {/* Materials Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 pt-4 border-t">
                      {batch.perMaterial.map((mat) => {
                        const isManuallyEdited = Math.abs(mat.kgApplied - mat.kgAuto) > 0.001;
                        return (
                          <div
                            key={mat.materialId}
                            className="p-3 bg-muted/50 rounded-lg min-w-0"
                          >
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <span className="text-sm font-medium truncate flex-1 min-w-0 leading-tight">
                                {getMaterialLabel(mat.materialId)}
                              </span>
                              {isManuallyEdited && (
                                <Badge variant="outline" className="text-xs flex-shrink-0 whitespace-nowrap leading-none m-0">
                                  Düzenlendi
                                </Badge>
                              )}
                            </div>
                            <div className="space-y-1.5">
                              <div className="flex justify-between items-center gap-2 text-xs leading-tight">
                                <span className="text-muted-foreground whitespace-nowrap">Kullanılan:</span>
                                <span className="font-mono font-semibold text-foreground whitespace-nowrap">
                                  {mat.kgApplied.toFixed(2)} kg
                                </span>
                              </div>
                              <div className="flex justify-between items-center gap-2 text-xs leading-tight">
                                <span className="text-muted-foreground whitespace-nowrap">Önce:</span>
                                <span className="font-mono text-muted-foreground whitespace-nowrap">
                                  {mat.remainingBefore.toFixed(2)} kg
                                </span>
                              </div>
                              <div className="flex justify-between items-center gap-2 text-xs leading-tight">
                                <span className="text-muted-foreground whitespace-nowrap">Sonra:</span>
                                <span className="font-mono text-muted-foreground whitespace-nowrap">
                                  {mat.remainingAfter.toFixed(2)} kg
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Actions */}
                    {pantone && (
                      <div className="flex items-center gap-2 pt-4 border-t">
                        <Link href={`/pantone/${batch.pantoneId}`} prefetch={true}>
                          <Button variant="outline" size="sm" className="leading-none">
                            Pantone Detayına Git
                          </Button>
                        </Link>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

