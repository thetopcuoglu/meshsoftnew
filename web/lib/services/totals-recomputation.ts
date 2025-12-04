/**
 * Totals Recomputation Service
 * Recomputes fabric totals based on transactions
 * This runs client-side as a fallback (Cloud Functions would be ideal)
 */

import { collection, query, where, getDocs, doc, updateDoc } from 'firebase/firestore';
import { getDb } from '../firebase';
import type { MaterialTotals } from '../types';
import type { TransactionDoc } from '../firestore-types';

/**
 * Recompute totals for a specific fabric based on its transactions
 */
export async function recomputeFabricTotals(fabricId: string): Promise<void> {
  const db = getDb();

  // Fetch all non-deleted transactions for this fabric
  const transactionsRef = collection(db, 'transactions');
  const q = query(
    transactionsRef,
    where('fabricId', '==', fabricId),
    where('isDeleted', '==', false)
  );

  const snapshot = await getDocs(q);
  const transactions = snapshot.docs.map((doc) => doc.data() as TransactionDoc);

  // Group by material
  const byMaterial: Record<string, MaterialTotals> = {};

  transactions.forEach((tx) => {
    if (!byMaterial[tx.materialId]) {
      byMaterial[tx.materialId] = {
        alinanKg: 0,
        verilenKg: 0,
        gelenKg: 0,
        kesilenKg: 0,
        kalanKg: 0,
        acikKg: 0,
        ihtiyacKg: 0,
      };
    }

    const totals = byMaterial[tx.materialId];

    switch (tx.type) {
      case 'ALINAN':
        totals.alinanKg += tx.kg;
        break;
      case 'VERILEN':
        totals.verilenKg += tx.kg;
        break;
      case 'GELEN':
        totals.gelenKg += tx.kg;
        break;
      case 'KESILEN':
        totals.kesilenKg += tx.kg;
        break;
    }
  });

  // Calculate derived fields for each material
  Object.values(byMaterial).forEach((totals) => {
    // Kalan = Gelen - Kesilen
    totals.kalanKg = totals.gelenKg - totals.kesilenKg;

    // Açık = Verilen - Gelen
    totals.acikKg = totals.verilenKg - totals.gelenKg;

    // İhtiyaç = Alınan - Verilen
    totals.ihtiyacKg = totals.alinanKg - totals.verilenKg;
  });

  // Compute overall totals
  const overallTotals: MaterialTotals = {
    alinanKg: 0,
    verilenKg: 0,
    gelenKg: 0,
    kesilenKg: 0,
    kalanKg: 0,
    acikKg: 0,
    ihtiyacKg: 0,
  };

  Object.values(byMaterial).forEach((totals) => {
    overallTotals.alinanKg += totals.alinanKg;
    overallTotals.verilenKg += totals.verilenKg;
    overallTotals.gelenKg += totals.gelenKg;
    overallTotals.kesilenKg += totals.kesilenKg;
    overallTotals.kalanKg += totals.kalanKg;
    overallTotals.acikKg += totals.acikKg;
    overallTotals.ihtiyacKg += totals.ihtiyacKg;
  });

  // Update the fabric document
  const fabricRef = doc(db, 'fabrics', fabricId);
  await updateDoc(fabricRef, {
    totalsByType: byMaterial,
    totalsOverall: overallTotals,
  });
}

/**
 * Setup a listener that recomputes totals when transactions change
 * This is a client-side fallback for Cloud Functions
 */
export function setupTotalsRecomputation(): void {
  // This would ideally be a Cloud Function trigger
  // For now, we'll recompute totals after each transaction is created
  // The UI components will call recomputeFabricTotals after creating transactions
  console.log('Totals recomputation service initialized (client-side fallback)');
}
