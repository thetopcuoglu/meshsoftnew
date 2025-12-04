/**
 * API Route to cleanup all Firestore collections
 * DELETE /api/cleanup-firestore
 */

import { NextResponse } from 'next/server';
import { collection, getDocs, deleteDoc, doc } from 'firebase/firestore';
import { getDb } from '@/lib/firebase';

export async function DELETE() {
  try {
    const db = getDb();
    const collections = ['fabrics', 'transactions', 'materials', 'products', 'cutBatches'];

    let totalDeleted = 0;

    for (const collectionName of collections) {
      const collectionRef = collection(db, collectionName);
      const snapshot = await getDocs(collectionRef);

      console.log(`Deleting ${snapshot.size} documents from ${collectionName}...`);

      for (const document of snapshot.docs) {
        await deleteDoc(doc(db, collectionName, document.id));
        totalDeleted++;
      }
    }

    return NextResponse.json({
      success: true,
      message: `Successfully deleted ${totalDeleted} documents from Firestore`,
      collections: collections,
    });
  } catch (error: any) {
    console.error('Cleanup error:', error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
