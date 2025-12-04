'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createPantone } from '@/lib/math-bridge';
import { createFabric, subscribeMaterials } from '@/lib/repositories/firestore-repository';
import { CreatePantoneSchema } from '@/lib/validation/schemas';
import type { MaterialType } from '@/lib/types';
import { generateId } from '@/lib/utils';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowLeft, Save } from 'lucide-react';
import Link from 'next/link';

export default function NewPantonePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [materials, setMaterials] = useState<Array<{ id: string; label: string }>>([]);

  const [formData, setFormData] = useState({
    pantoneCode: '',
    name: '',
    colorHex: '#000000',
    enabledMaterials: [] as MaterialType[],
  });

  useEffect(() => {
    // Subscribe to materials from Firestore
    const unsubscribe = subscribeMaterials(setMaterials);
    return () => unsubscribe();
  }, []);

  const handleMaterialToggle = (material: MaterialType) => {
    setFormData((prev) => ({
      ...prev,
      enabledMaterials: prev.enabledMaterials.includes(material)
        ? prev.enabledMaterials.filter((m) => m !== material)
        : [...prev.enabledMaterials, material],
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      // Validate with Zod
      const validated = CreatePantoneSchema.parse({
        pantoneCode: formData.pantoneCode.trim(),
        name: formData.name.trim() || undefined,
        colorHex: formData.colorHex || undefined,
        enabledMaterials: formData.enabledMaterials,
      });

      // Create Pantone using math library (for initial structure)
      const id = generateId('pnt');
      const pantone = createPantone(
        id,
        {
          pantoneCode: validated.pantoneCode,
          name: validated.name,
          colorHex: validated.colorHex,
        },
        validated.enabledMaterials
      );

      // Save to Firestore
      await createFabric(pantone);

      // Navigate to detail page
      router.push(`/pantone/${id}`);
    } catch (err: any) {
      if (err.errors) {
        // Zod validation error
        const firstError = err.errors[0];
        setError(firstError.message);
      } else {
        setError(err.message || 'Bir hata oluştu');
      }
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/">
          <Button variant="outline" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold">Yeni Pantone Oluştur</h1>
          <p className="text-muted-foreground mt-1">
            Yeni bir kumaş rengi ve malzeme kombinasyonu ekleyin
          </p>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Pantone Bilgileri</CardTitle>
            <CardDescription>
              Pantone kodunu ve isteğe bağlı diğer bilgileri girin
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Pantone Code */}
            <div className="space-y-2">
              <Label htmlFor="pantoneCode">
                Pantone Kodu <span className="text-destructive">*</span>
              </Label>
              <Input
                id="pantoneCode"
                placeholder="Örn: 19-4052"
                value={formData.pantoneCode}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, pantoneCode: e.target.value }))
                }
                required
                autoFocus
              />
            </div>

            {/* Name */}
            <div className="space-y-2">
              <Label htmlFor="name">İsim (Opsiyonel)</Label>
              <Input
                id="name"
                placeholder="Örn: Classic Blue"
                value={formData.name}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, name: e.target.value }))
                }
              />
            </div>

            {/* Color Hex */}
            <div className="space-y-2">
              <Label htmlFor="colorHex">Renk (Opsiyonel)</Label>
              <div className="flex gap-2">
                <Input
                  id="colorHex"
                  type="color"
                  value={formData.colorHex}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, colorHex: e.target.value }))
                  }
                  className="w-20 h-10 p-1 cursor-pointer"
                />
                <Input
                  type="text"
                  value={formData.colorHex}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, colorHex: e.target.value }))
                  }
                  placeholder="#000000"
                  pattern="^#[0-9A-Fa-f]{6}$"
                  className="flex-1"
                />
              </div>
            </div>

            {/* Enabled Materials */}
            <div className="space-y-3">
              <Label>
                Malzeme Tipleri <span className="text-destructive">*</span>
              </Label>
              <p className="text-sm text-muted-foreground">
                Bu Pantone için takip edilecek malzemeleri seçin
              </p>
              <div className="space-y-2">
                {materials.map((material) => (
                  <label
                    key={material.id}
                    className="flex items-center gap-3 p-3 border rounded-md cursor-pointer hover:bg-accent transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={formData.enabledMaterials.includes(material.id)}
                      onChange={() => handleMaterialToggle(material.id)}
                      className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-2 focus:ring-primary"
                    />
                    <span className="font-medium">{material.label}</span>
                  </label>
                ))}
              </div>
              {formData.enabledMaterials.length === 0 && (
                <p className="text-sm text-destructive">
                  En az bir malzeme tipi seçmelisiniz
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex justify-end gap-3 mt-6">
          <Link href="/">
            <Button type="button" variant="outline" disabled={loading}>
              İptal
            </Button>
          </Link>
          <Button type="submit" disabled={loading || formData.enabledMaterials.length === 0}>
            {loading ? (
              'Oluşturuluyor...'
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Oluştur
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
