import React from 'react';
import Link from 'next/link';
import type { Pantone } from '@/lib/types';
import { getMaterialLabel } from '@/lib/types';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Trash2 } from 'lucide-react';

interface PantoneCardProps {
  pantone: Pantone;
  onDelete?: (id: string) => void;
}

export const PantoneCard = React.memo(function PantoneCard({ pantone, onDelete }: PantoneCardProps) {
  const handleDelete = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onDelete && confirm(`${pantone.metadata.pantoneCode} pantone'unu silmek istediğinizden emin misiniz?`)) {
      onDelete(pantone.id);
    }
  };

  return (
    <Link href={`/pantone/${pantone.id}`} prefetch={true}>
      <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full group relative">
        {onDelete && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-2 right-2 h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity z-10"
            onClick={handleDelete}
            title="Pantone'u Sil"
          >
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        )}
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <CardTitle className="truncate">{pantone.metadata.pantoneCode}</CardTitle>
              {pantone.metadata.name && (
                <CardDescription className="mt-1 truncate">
                  {pantone.metadata.name}
                </CardDescription>
              )}
            </div>
            {pantone.metadata.colorHex && (
              <div
                className="w-10 h-10 rounded-md border-2 border-white shadow-sm flex-shrink-0"
                style={{ backgroundColor: pantone.metadata.colorHex }}
                title={pantone.metadata.colorHex}
              />
            )}
          </div>

          {/* Enabled Materials */}
          <div className="flex flex-wrap gap-1 mt-3">
            {Array.from(pantone.enabledMaterials).map((material) => (
              <Badge key={material} variant="secondary" className="text-xs">
                {getMaterialLabel(material)}
              </Badge>
            ))}
          </div>
        </CardHeader>

        <CardContent>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-muted-foreground text-xs mb-1">Gelen</p>
                <p className="font-semibold">{pantone.overallTotals.gelenKg.toFixed(2)} kg</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs mb-1">Kesilen</p>
                <p className="font-semibold">{pantone.overallTotals.kesilenKg.toFixed(2)} kg</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs mb-1">Kalan</p>
                <p className="font-semibold text-success">{pantone.overallTotals.kalanKg.toFixed(2)} kg</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs mb-1">Açık</p>
                <p className="font-semibold text-warning">{pantone.overallTotals.acikKg.toFixed(2)} kg</p>
              </div>
            </div>

            {pantone.overallTotals.ihtiyacKg > 0 && (
              <div className="pt-3 border-t">
                <p className="text-xs text-muted-foreground">İhtiyaç</p>
                <p className="text-sm font-semibold">{pantone.overallTotals.ihtiyacKg.toFixed(2)} kg</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}, (prevProps, nextProps) => {
  // Custom comparison for better performance
  return (
    prevProps.pantone.id === nextProps.pantone.id &&
    prevProps.pantone.updatedAt.getTime() === nextProps.pantone.updatedAt.getTime() &&
    prevProps.pantone.overallTotals.gelenKg === nextProps.pantone.overallTotals.gelenKg &&
    prevProps.pantone.overallTotals.kesilenKg === nextProps.pantone.overallTotals.kesilenKg &&
    prevProps.pantone.overallTotals.kalanKg === nextProps.pantone.overallTotals.kalanKg &&
    prevProps.pantone.overallTotals.acikKg === nextProps.pantone.overallTotals.acikKg &&
    prevProps.pantone.overallTotals.ihtiyacKg === nextProps.pantone.overallTotals.ihtiyacKg &&
    prevProps.onDelete === nextProps.onDelete
  );
});




