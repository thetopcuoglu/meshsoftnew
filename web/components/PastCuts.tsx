'use client';

import { useState, useEffect } from 'react';
import {
  subscribeCutBatches,
  subscribeTransactions,
  updateTransaction,
  updateCutBatch
} from '@/lib/repositories/firestore-repository';
import { recomputeFabricTotals } from '@/lib/services/totals-recomputation';
import type { Pantone, CutBatch, Transaction } from '@/lib/types';
import { getMaterialLabel } from '@/lib/types';
import { CutReportButton } from '@/components/pdf/CutReportButton';
import { Card, CardHeader, CardTitle, CardContent } from './ui/card';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Alert, AlertDescription } from './ui/alert';
import { Undo2, AlertTriangle, CheckCircle } from 'lucide-react';

interface PastCutsProps {
  pantone: Pantone;
  onBatchDeleted: () => void; // Callback for when batch is deleted (optional)
}

export function PastCuts({ pantone }: PastCutsProps) {
  const [batches, setBatches] = useState<CutBatch[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [undoing, setUndoing] = useState<string | null>(null);

  useEffect(() => {
    // Subscribe to cut batches for this fabric
    const unsubBatches = subscribeCutBatches(pantone.id, (batches) => {
      // Filter out deleted, sort by date desc
      const activeBatches = batches
        .filter(b => !b.isDeleted)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      setBatches(activeBatches);
      setLoading(false);
    });

    // Subscribe to transactions to track batch associations
    const unsubTxs = subscribeTransactions(pantone.id, setTransactions);

    return () => {
      unsubBatches();
      unsubTxs();
    };
  }, [pantone.id]);

  async function handleUndo(batch: CutBatch) {
    if (!confirm(`"${batch.productName}" kesimini geri almak istediğinizden emin misiniz? Bu işlem stoğu geri yükleyecektir.`)) {
      return;
    }

    setUndoing(batch.id);
    setError('');
    setSuccess('');

    try {
      // Soft delete the batch
      await updateCutBatch(batch.id, { isDeleted: true });

      // Soft delete associated transactions
      const batchTxs = transactions.filter(tx => tx.batchId === batch.id && !tx.isDeleted);

      for (const tx of batchTxs) {
        await updateTransaction(tx.id, { isDeleted: true });
      }

      // Recompute fabric totals
      await recomputeFabricTotals(pantone.id);

      // Show success message
      setSuccess('Kesim başarıyla geri alındı');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      console.error('Undo failed:', err);
      setError('Geri alma işlemi başarısız oldu: ' + err.message);
    } finally {
      setUndoing(null);
    }
  }


  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center text-muted-foreground">Yükleniyor...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Geçmiş Kesimler</CardTitle>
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

        {batches.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            Henüz kesim yapılmamış.
          </p>
        ) : (
          <div className="space-y-4">
            {batches.map(batch => (
              <div
                key={batch.id}
                className="border rounded-lg p-4 space-y-3 hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-semibold text-lg">{batch.productName}</h4>
                    <p className="text-sm text-muted-foreground">
                      {new Date(batch.createdAt).toLocaleString('tr-TR')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      {batch.qtyRequested} adet
                    </Badge>
                    <Badge variant="secondary" className="text-xs">
                      Darboğaz: {getMaterialLabel(batch.bottleneck)}
                    </Badge>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-sm">
                  {batch.perMaterial.map(mat => {
                    const isManuallyEdited = Math.abs(mat.kgApplied - mat.kgAuto) > 0.001;
                    return (
                      <div
                        key={mat.materialId}
                        className="flex justify-between items-center p-2 bg-muted/50 rounded"
                      >
                        <span className="font-medium">
                          {getMaterialLabel(mat.materialId)}:
                        </span>
                        <span className={`font-mono ${isManuallyEdited ? 'font-bold text-primary' : ''}`}>
                          {mat.kgApplied.toFixed(3)} kg
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t">
                  <CutReportButton pantone={pantone} batch={batch} size="sm" />
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleUndo(batch)}
                    disabled={undoing === batch.id}
                  >
                    <Undo2 className="h-4 w-4 mr-2" />
                    {undoing === batch.id ? 'Geri alınıyor...' : 'Geri Al'}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
