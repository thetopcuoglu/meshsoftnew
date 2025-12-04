import { PantoneDetailClient } from './PantoneDetailClient';
import { getAllFabrics } from '@/lib/repositories/firestore-repository';
import { initializeFirebase } from '@/lib/firebase';

// Optional catch-all route for static export - handles both /pantone and /pantone/abc paths
// Firebase Hosting rewrites all routes to index.html, so client-side routing works
export async function generateStaticParams() {
  try {
    // Initialize Firebase
    initializeFirebase();
    
    // Get all fabrics to generate static params for existing pantones
    const fabrics = await getAllFabrics();
    
    // Return params for existing pantones
    // New pantones added after build will be handled client-side via Firebase Hosting rewrites
    return fabrics.map((fabric) => ({
      id: [fabric.id],
    }));
  } catch (error) {
    // If Firebase is not available during build, return empty array
    // Pages will be generated at runtime via client-side routing
    console.warn('Failed to fetch fabrics for static generation:', error);
    return [];
  }
}

export default function PantoneDetailPage() {
  return <PantoneDetailClient />;
}

