'use client';

import { useEffect, useState, useMemo, useCallback, useDeferredValue } from 'react';
import Link from 'next/link';
import type { Pantone } from '@/lib/types';
import { subscribeFabrics, deleteFabric } from '@/lib/repositories/firestore-repository';
import { initializeFirebase } from '@/lib/firebase';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Search, Palette, Plus } from 'lucide-react';
import { PantoneCard } from '@/components/PantoneCard';

export default function Dashboard() {
  const [pantones, setPantones] = useState<Pantone[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  
  // Use deferred value for search to improve input responsiveness
  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    // Initialize Firebase
    initializeFirebase();

    // Subscribe to fabrics
    const unsubscribe = subscribeFabrics((fabrics) => {
      // Sort by most recently updated (immutable)
      const sorted = [...fabrics].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
      setPantones(sorted);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Memoize filtered results for performance with deferred search
  const filtered = useMemo(() => {
    if (!deferredSearch.trim()) return pantones;
    const searchLower = deferredSearch.toLowerCase();
    return pantones.filter((p) => {
      return (
        p.metadata.pantoneCode.toLowerCase().includes(searchLower) ||
        p.metadata.name?.toLowerCase().includes(searchLower)
      );
    });
  }, [pantones, deferredSearch]);

  // Memoize search handler
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
  }, []);

  const handleDeletePantone = useCallback(async (id: string) => {
    try {
      await deleteFabric(id);
    } catch (err: any) {
      alert(err.message || 'Pantone silinirken hata oluştu');
    }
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
      <div className="flex flex-col gap-3 sm:gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            <span className="bg-gradient-to-r from-indigo-600 to-blue-600 bg-clip-text text-transparent">
              MeshSoft
            </span>
            <span className="text-gray-900 ml-2">Cut</span>
          </h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">
            Pantone bazlı kumaş stok ve kesim yönetim sistemi
          </p>
        </div>
        <Link href="/pantone/new" prefetch={true}>
          <Button className="w-full md:w-auto">
            <Plus className="h-4 w-4 mr-2" />
            Yeni Pantone Ekle
          </Button>
        </Link>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Pantone kodu veya isim ile ara..."
          value={search}
          onChange={handleSearchChange}
          className="pl-10"
        />
      </div>

      {/* Empty State */}
      {pantones.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Palette className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Henüz Pantone yok</h3>
            <p className="text-sm text-muted-foreground mb-4 text-center max-w-sm">
              İlk Pantone'unuzu oluşturarak başlayın. Her Pantone için malzeme tiplerine göre stok takibi yapabilirsiniz.
            </p>
            <Link href="/pantone/new" prefetch={true}>
              <Button>
                Yeni Pantone Oluştur
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Pantone Grid */}
      {filtered.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {filtered.map((pantone) => (
            <PantoneCard key={pantone.id} pantone={pantone} onDelete={handleDeletePantone} />
          ))}
        </div>
      )}

      {/* No Results */}
      {filtered.length === 0 && pantones.length > 0 && (
        <Card className="border-dashed">
          <CardContent className="py-16 text-center">
            <p className="text-muted-foreground">
              "{search}" için sonuç bulunamadı
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
