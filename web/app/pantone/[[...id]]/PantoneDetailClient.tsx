'use client';

import { useEffect, useState, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  subscribeFabric,
  subscribeTransactions,
  createTransaction,
  markTransactionDeleted
} from '@/lib/repositories/firestore-repository';
import { recomputeFabricTotals } from '@/lib/services/totals-recomputation';
import type { Pantone, Transaction, MaterialType, TransactionType } from '@/lib/types';
import { getMaterialLabel, TRANSACTION_LABELS, TRANSACTION_COLORS } from '@/lib/types';
import { CreateTransactionSchema } from '@/lib/validation/schemas';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { CutByProduct } from '@/components/CutByProduct';
import { PastCuts } from '@/components/PastCuts';
import { PantoneReportButton } from '@/components/pdf/PantoneReportButton';
import { ArrowLeft, Plus, AlertTriangle, Trash2 } from 'lucide-react';

export function PantoneDetailClient() {
  const params = useParams();
  const router = useRouter();
  
  // Optional catch-all route: params.id can be undefined, array, or string
  const idParam = params.id;
  const id = idParam 
    ? (Array.isArray(idParam) ? idParam[0] : (idParam as string))
    : undefined;

  const [pantone, setPantone] = useState<Pantone | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMaterial, setSelectedMaterial] = useState<MaterialType | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'cuts'>('overview');
  const [submitting, setSubmitting] = useState(false);

  // Get last used transaction type for this fabric from localStorage
  const getLastTransactionType = (fabricId: string): TransactionType => {
    if (typeof window === 'undefined') return 'ALINAN';
    try {
      const key = `lastTxType:${fabricId}`;
      const lastType = localStorage.getItem(key);
      if (lastType && ['ALINAN', 'VERILEN', 'GELEN', 'KESILEN'].includes(lastType)) {
        return lastType as TransactionType;
      }
    } catch (error) {
      console.warn('Failed to read last transaction type:', error);
    }
    return 'ALINAN';
  };

  // Save last used transaction type for this fabric
  const saveLastTransactionType = (fabricId: string, type: TransactionType) => {
    if (typeof window === 'undefined') return;
    try {
      const key = `lastTxType:${fabricId}`;
      localStorage.setItem(key, type);
    } catch (error) {
      console.warn('Failed to save last transaction type:', error);
    }
  };

  // Transaction form state - initialize with last used type
  const [txForm, setTxForm] = useState({
    type: id ? getLastTransactionType(id) : ('ALINAN' as TransactionType),
    kg: '',
    date: new Date().toISOString().split('T')[0],
  });

  // Update form type when fabric ID changes
  useEffect(() => {
    if (id) {
      const lastType = getLastTransactionType(id);
      setTxForm(prev => ({ ...prev, type: lastType }));
    }
  }, [id]);

  // Redirect to home if no id (optional catch-all handles /pantone path)
  useEffect(() => {
    if (!id) {
      router.push('/');
      return;
    }
  }, [id, router]);

  useEffect(() => {
    if (!id) return;

    // Subscribe to fabric
    const unsubFabric = subscribeFabric(id, (fabric) => {
      if (fabric) {
        setPantone(fabric);
        setLoading(false);
        setError(null);

        // Set first material as default if not selected
        if (!selectedMaterial && fabric.enabledMaterials.size > 0) {
          setSelectedMaterial(Array.from(fabric.enabledMaterials)[0]);
        }
      } else {
        // Fabric was deleted, redirect to home
        setError('Pantone bulunamadı veya silinmiş');
        setLoading(false);
        setTimeout(() => {
          router.push('/');
        }, 2000);
      }
    });

    // Subscribe to transactions
    const unsubTxs = subscribeTransactions(id, (txs) => {
      // Filter and sort transactions (immutable)
      const filtered = txs.filter((t) => !t.isDeleted);
      const sorted = [...filtered].sort((a, b) => b.date.getTime() - a.date.getTime());
      setTransactions(sorted);
    });

    return () => {
      unsubFabric();
      unsubTxs();
    };
  }, [id, selectedMaterial]);

  // Memoize recent transactions (first 20)
  const recentTransactions = useMemo(() => {
    return transactions.slice(0, 20);
  }, [transactions]);

  async function handleAddTransaction(e: React.FormEvent) {
    e.preventDefault();
    if (!pantone || !selectedMaterial || !id) return;

    setError(null);
    setWarning(null);
    setSubmitting(true);

    try {
      // Validate
      const validated = CreateTransactionSchema.parse({
        fabricId: id,
        materialType: selectedMaterial,
        type: txForm.type,
        kg: parseFloat(txForm.kg),
        date: new Date(txForm.date),
      });

      // Create transaction in Firestore
      await createTransaction(validated);

      // Save last used transaction type
      if (id) {
        saveLastTransactionType(id, validated.type);
      }

      // Recompute totals
      await recomputeFabricTotals(id);

      // Reset form but keep the same type
      setTxForm({
        type: validated.type, // Keep the same type for quick repeated entries
        kg: '',
        date: new Date().toISOString().split('T')[0],
      });
      
      // Focus back on kg input for quick entry
      const kgInput = document.getElementById('kg') as HTMLInputElement;
      if (kgInput) {
        kgInput.focus();
      }
    } catch (err: any) {
      if (err.errors) {
        setError(err.errors[0].message);
      } else {
        setError(err.message || 'İşlem eklenirken hata oluştu');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteTransaction(txId: string) {
    if (!id) return;
    
    if (!confirm('Bu işlemi silmek istediğinizden emin misiniz?')) {
      return;
    }

    try {
      setError(null);
      // Mark transaction as deleted
      await markTransactionDeleted(txId);
      
      // Recompute totals
      await recomputeFabricTotals(id);
    } catch (err: any) {
      setError(err.message || 'İşlem silinirken hata oluştu');
    }
  }

  if (!id) {
    return null; // Will redirect to home
  }

  if (loading) {
    return <div className="text-center py-12">Yükleniyor...</div>;
  }

  if (error && !pantone) {
    return (
      <div className="max-w-2xl mx-auto">
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Hata</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <div className="mt-4">
          <Link href="/" prefetch={true}>
            <Button variant="outline">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Dashboard'a Dön
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!pantone) return null;

  const selectedTotals = selectedMaterial ? pantone.materials[selectedMaterial] : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/" prefetch={true}>
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-bold">{pantone.metadata.pantoneCode}</h1>
              {pantone.metadata.colorHex && (
                <div
                  className="w-8 h-8 rounded border-2 border-white shadow-sm"
                  style={{ backgroundColor: pantone.metadata.colorHex }}
                />
              )}
            </div>
            {pantone.metadata.name && (
              <p className="text-muted-foreground mt-1">{pantone.metadata.name}</p>
            )}
          </div>
        </div>
        <PantoneReportButton pantone={pantone} transactions={transactions} />
      </div>

      {/* Overall Totals */}
      <Card>
        <CardHeader>
          <CardTitle>Genel Toplam</CardTitle>
          <CardDescription>Tüm malzemeler için toplam değerler</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Gelen</p>
              <p className="text-2xl font-bold">{pantone.overallTotals.gelenKg.toFixed(2)} kg</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Kesilen</p>
              <p className="text-2xl font-bold">{pantone.overallTotals.kesilenKg.toFixed(2)} kg</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Kalan</p>
              <p className="text-2xl font-bold text-success">
                {pantone.overallTotals.kalanKg.toFixed(2)} kg
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Açık</p>
              <p className="text-2xl font-bold text-warning">
                {pantone.overallTotals.acikKg.toFixed(2)} kg
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="flex gap-2 border-b">
        <button
          className={`px-4 py-2 font-medium border-b-2 transition-colors ${
            activeTab === 'overview'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
          onClick={() => setActiveTab('overview')}
        >
          Genel Bakış
        </button>
        <button
          className={`px-4 py-2 font-medium border-b-2 transition-colors ${
            activeTab === 'cuts'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
          onClick={() => setActiveTab('cuts')}
        >
          Kesimler
        </button>
      </div>

      {activeTab === 'overview' && (
        <>
          {/* Material Selection */}
          <Card>
            <CardHeader>
              <CardTitle>Malzeme Seçimi</CardTitle>
              <CardDescription>İşlem eklemek için malzeme seçin</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {Array.from(pantone.enabledMaterials).map((material) => (
                  <Button
                    key={material}
                    variant={selectedMaterial === material ? 'default' : 'outline'}
                    onClick={() => setSelectedMaterial(material)}
                  >
                    {getMaterialLabel(material)}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Material Totals */}
          {selectedMaterial && selectedTotals && (
            <Card>
              <CardHeader>
                <CardTitle>{getMaterialLabel(selectedMaterial)} - Detaylı Bilgi</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Alınan</p>
                    <p className="text-xl font-semibold">{selectedTotals.alinanKg.toFixed(2)} kg</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Verilen</p>
                    <p className="text-xl font-semibold">{selectedTotals.verilenKg.toFixed(2)} kg</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Gelen</p>
                    <p className="text-xl font-semibold">{selectedTotals.gelenKg.toFixed(2)} kg</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Kesilen</p>
                    <p className="text-xl font-semibold">{selectedTotals.kesilenKg.toFixed(2)} kg</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Kalan</p>
                    <p className="text-xl font-semibold text-success">
                      {selectedTotals.kalanKg.toFixed(2)} kg
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Açık</p>
                    <p className="text-xl font-semibold text-warning">
                      {selectedTotals.acikKg.toFixed(2)} kg
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">İhtiyaç</p>
                    <p className="text-xl font-semibold">{selectedTotals.ihtiyacKg.toFixed(2)} kg</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Add Transaction Form */}
          {selectedMaterial && (
            <Card>
              <CardHeader>
                <CardTitle>Yeni İşlem Ekle</CardTitle>
                <CardDescription>
                  {getMaterialLabel(selectedMaterial)} için işlem ekleyin
                </CardDescription>
              </CardHeader>
              <CardContent>
                {error && (
                  <Alert variant="destructive" className="mb-4">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                {warning && (
                  <Alert className="mb-4">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{warning}</AlertDescription>
                  </Alert>
                )}
                <form 
                  onSubmit={handleAddTransaction} 
                  className="space-y-4"
                  onKeyDown={(e) => {
                    // Keyboard shortcuts: 1,2,3,4 for transaction types
                    // Only trigger when not typing in an input field (unless it's empty)
                    const target = e.target as HTMLElement;
                    const isInput = target instanceof HTMLInputElement;
                    const isTextarea = target instanceof HTMLTextAreaElement;
                    
                    // Allow shortcuts when not in input, or when input is empty
                    if (!isInput && !isTextarea) {
                      if (e.key === '1' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
                        e.preventDefault();
                        setTxForm({ ...txForm, type: 'ALINAN' });
                      } else if (e.key === '2' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
                        e.preventDefault();
                        setTxForm({ ...txForm, type: 'VERILEN' });
                      } else if (e.key === '3' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
                        e.preventDefault();
                        setTxForm({ ...txForm, type: 'GELEN' });
                      } else if (e.key === '4' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
                        e.preventDefault();
                        setTxForm({ ...txForm, type: 'KESILEN' });
                      }
                    } else if (isInput && target.id === 'kg' && target.value === '' && ['1', '2', '3', '4'].includes(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey) {
                      // Allow shortcuts when kg input is empty
                      e.preventDefault();
                      if (e.key === '1') setTxForm({ ...txForm, type: 'ALINAN' });
                      else if (e.key === '2') setTxForm({ ...txForm, type: 'VERILEN' });
                      else if (e.key === '3') setTxForm({ ...txForm, type: 'GELEN' });
                      else if (e.key === '4') setTxForm({ ...txForm, type: 'KESILEN' });
                    }
                  }}
                >
                  <div className="space-y-4">
                    {/* Transaction Type Segmented Control */}
                    <div>
                      <Label htmlFor="type" className="mb-2 block text-sm font-medium">
                        İşlem Tipi
                      </Label>
                      {/* Hidden select for accessibility */}
                      <select
                        id="type"
                        className="sr-only"
                        value={txForm.type}
                        onChange={(e) =>
                          setTxForm({ ...txForm, type: e.target.value as TransactionType })
                        }
                        aria-label="İşlem Tipi"
                      >
                        <option value="ALINAN">Alınan (müşteri talebi)</option>
                        <option value="VERILEN">Verilen (kumaşçıya sipariş)</option>
                        <option value="GELEN">Gelen</option>
                        <option value="KESILEN">Kesilen</option>
                      </select>
                      {/* Pill Button Segmented Control */}
                      <div className="flex flex-wrap gap-2">
                        {(['ALINAN', 'VERILEN', 'GELEN', 'KESILEN'] as TransactionType[]).map((type, index) => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setTxForm({ ...txForm, type })}
                            className={`
                              flex-1 min-w-[120px] px-4 py-3 rounded-full font-medium text-sm transition-all
                              focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500
                              ${txForm.type === type
                                ? 'bg-indigo-600 text-white shadow-md hover:bg-indigo-700'
                                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                              }
                            `}
                            aria-pressed={txForm.type === type}
                            aria-label={`${TRANSACTION_LABELS[type]} (Kısayol: ${index + 1})`}
                          >
                            <span className="block">{TRANSACTION_LABELS[type]}</span>
                            <span className={`text-xs block mt-0.5 ${txForm.type === type ? 'opacity-75' : 'opacity-50'}`}>
                              ({index + 1})
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="kg">Miktar (kg)</Label>
                        <Input
                          id="kg"
                          type="number"
                          step="0.001"
                          min="0"
                          placeholder="0.000"
                          value={txForm.kg}
                          onChange={(e) => setTxForm({ ...txForm, kg: e.target.value })}
                          required
                          autoFocus
                        />
                      </div>
                      <div>
                        <Label htmlFor="date">Tarih</Label>
                        <Input
                          id="date"
                          type="date"
                          value={txForm.date}
                          onChange={(e) => setTxForm({ ...txForm, date: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    
                    <Button type="submit" disabled={submitting} className="w-full md:w-auto">
                      <Plus className="mr-2 h-4 w-4" />
                      {submitting ? 'Ekleniyor...' : 'İşlem Ekle'}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Recent Transactions */}
          <Card>
            <CardHeader>
              <CardTitle>Son İşlemler</CardTitle>
              <CardDescription>En son 20 işlem</CardDescription>
            </CardHeader>
            <CardContent>
              {transactions.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">
                  Henüz işlem eklenmemiş
                </p>
              ) : (
                <div className="space-y-2">
                  {recentTransactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between p-3 border rounded-md hover:bg-accent/50 transition-colors group"
                    >
                      <div className="flex items-center gap-3">
                        <Badge className={TRANSACTION_COLORS[tx.type]}>
                          {TRANSACTION_LABELS[tx.type]}
                        </Badge>
                        <span className="font-medium">{getMaterialLabel(tx.materialType)}</span>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-lg font-semibold">{tx.kg.toFixed(3)} kg</span>
                        <span className="text-sm text-muted-foreground">
                          {tx.date.toLocaleDateString('tr-TR')}
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteTransaction(tx.id);
                          }}
                          title="İşlemi Sil"
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {activeTab === 'cuts' && (
        <>
          <CutByProduct pantone={pantone} onCutComplete={() => {}} />
          <PastCuts pantone={pantone} onBatchDeleted={() => {}} />
        </>
      )}
    </div>
  );
}

