/**
 * Seed default materials if Firestore is empty
 */

import { collection, getDocs, writeBatch, doc } from 'firebase/firestore';
import { getDb } from '../firebase';

const DEFAULT_MATERIALS = [
  { id: 'suprem', label: 'Suprem' },
  { id: 'ikiIplik', label: 'İki İplik' },
  { id: 'ribana', label: 'Ribana' },
  { id: 'kaskorse', label: 'Kaşkorse' },
];

/**
 * Check if materials collection is empty and seed defaults
 */
export async function seedDefaultMaterials(): Promise<void> {
  const db = getDb();
  const materialsRef = collection(db, 'materials');

  // Check if materials exist
  const snapshot = await getDocs(materialsRef);

  if (snapshot.empty) {
    console.log('Materials collection is empty. Seeding default materials...');

    const batch = writeBatch(db);

    DEFAULT_MATERIALS.forEach((material) => {
      const materialRef = doc(db, 'materials', material.id);
      batch.set(materialRef, {
        id: material.id,
        label: material.label,
        createdAt: new Date(),
      });
    });

    await batch.commit();
    console.log('Default materials seeded successfully.');
  } else {
    console.log('Materials already exist. Skipping seeding.');
  }
}
