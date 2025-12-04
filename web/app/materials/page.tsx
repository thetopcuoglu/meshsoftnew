'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { subscribeMaterials, createMaterial } from '@/lib/repositories/firestore-repository';
import { registerMaterialLabel } from '@/lib/types';
import { ArrowLeft, Plus, AlertTriangle, CheckCircle } from 'lucide-react';

export default function MaterialsAdminPage() {
  const [materials, setMaterials] = useState<Array<{ id: string; label: string }>>([]);
  const [newId, setNewId] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // Subscribe to materials from Firestore
    const unsubscribe = subscribeMaterials((mats) => {
      setMaterials(mats);
      // Register labels for getMaterialLabel() function
      mats.forEach((m) => registerMaterialLabel(m.id, m.label));
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  async function handleCreate() {
    setError('');
    setSuccess('');
    setSubmitting(true);

    try {
      // Validate
      const id = newId.toLowerCase().trim().replace(/\s+/g, '');
      const label = newLabel.trim();

      if (!id || !label) {
        throw new Error('ID ve etiket gereklidir');
      }

      if (materials.some((m) => m.id === id)) {
        throw new Error('Bu ID zaten kullanılıyor');
      }

      if (!/^[a-z]+$/.test(id)) {
        throw new Error('ID sadece küçük harflerden oluşmalıdır (boşluk yok)');
      }

      // Create material in Firestore
      await createMaterial(id, label);

      // Register in local registry
      registerMaterialLabel(id, label);

      // Reset form
      setNewId('');
      setNewLabel('');
      setSuccess(`"${label}" malzemesi başarıyla eklendi!`);

      // Clear success after 3 seconds
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Malzeme eklenemedi');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto p-6 max-w-4xl">
        <div className="text-center py-12">Yükleniyor...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      {/* Header */}
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Ana Sayfa
        </Link>
        <h1 className="text-3xl font-bold">Malzeme Yönetimi</h1>
        <p className="text-muted-foreground mt-2">
          Yeni malzeme türleri ekleyin ve mevcut malzemeleri yönetin.
        </p>
      </div>

      <div className="grid gap-6">
        {/* Create New Material */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" />
              Yeni Malzeme Ekle
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {success && (
              <Alert className="bg-green-50 border-green-200">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <AlertDescription className="text-green-800">{success}</AlertDescription>
              </Alert>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="id">
                  ID (slug)
                  <span className="text-xs text-muted-foreground ml-2">
                    (örn: kaskorse, pamuk)
                  </span>
                </Label>
                <Input
                  id="id"
                  value={newId}
                  onChange={(e) => setNewId(e.target.value)}
                  placeholder="kaskorse"
                  className="lowercase"
                  disabled={submitting}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="label">
                  Etiket
                  <span className="text-xs text-muted-foreground ml-2">(görünen ad)</span>
                </Label>
                <Input
                  id="label"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Kaşkorse"
                  disabled={submitting}
                />
              </div>
            </div>

            <Button
              onClick={handleCreate}
              disabled={!newId.trim() || !newLabel.trim() || submitting}
            >
              <Plus className="h-4 w-4 mr-2" />
              {submitting ? 'Ekleniyor...' : 'Malzeme Ekle'}
            </Button>
          </CardContent>
        </Card>

        {/* List Materials */}
        <Card>
          <CardHeader>
            <CardTitle>Mevcut Malzemeler ({materials.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {materials.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground mb-2">Henüz malzeme eklenmemiş.</p>
                <p className="text-sm text-muted-foreground">
                  Yukarıdaki formu kullanarak ilk malzemenizi ekleyin.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {materials.map((mat) => (
                  <div
                    key={mat.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <code className="text-sm bg-muted px-2 py-1 rounded text-muted-foreground font-mono">
                        {mat.id}
                      </code>
                      <span className="font-medium">{mat.label}</span>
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
              <li>• Yeni eklenen malzemeler hemen tüm seçim menülerinde görünür</li>
              <li>• Pantone oluştururken veya düzenlerken malzemeleri etkinleştirin</li>
              <li>• Ürün bileşenlerinde sadece kayıtlı malzemeler kullanılabilir</li>
              <li>• ID'ler benzersiz olmalı ve sadece küçük harflerden oluşmalıdır</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
