import './globals.css';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Package, LayoutDashboard, Layers, Scissors } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';

export const metadata: Metadata = {
  title: 'MeshSoft Cut - Kumaş Kesim Yönetim Sistemi',
  description: 'Pantone bazlı kumaş stok ve kesim yönetim sistemi',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr" className="h-full">
      <body className="h-full">
        <div className="min-h-full">
          {/* Navigation */}
          <nav className="bg-white shadow-sm border-b sticky top-0 z-40">
            <div className="container mx-auto px-3 sm:px-4">
              <div className="flex h-14 sm:h-16 items-center justify-between">
                <Link href="/" prefetch={true} className="flex items-center flex-shrink-0">
                  <BrandLogo size="sm" className="sm:hidden" />
                  <BrandLogo size="md" className="hidden sm:flex" />
                </Link>

                {/* Desktop Navigation */}
                <div className="hidden md:flex items-center gap-2 lg:gap-4">
                  <Link
                    href="/"
                    prefetch={true}
                    className="flex items-center gap-1.5 lg:gap-2 px-2 lg:px-3 py-2 rounded-md text-sm font-medium hover:bg-accent transition-colors"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    <span>Dashboard</span>
                  </Link>
                  <Link
                    href="/products"
                    prefetch={true}
                    className="flex items-center gap-1.5 lg:gap-2 px-2 lg:px-3 py-2 rounded-md text-sm font-medium hover:bg-accent transition-colors"
                  >
                    <Package className="h-4 w-4" />
                    <span>Ürünler</span>
                  </Link>
                  <Link
                    href="/materials"
                    prefetch={true}
                    className="flex items-center gap-1.5 lg:gap-2 px-2 lg:px-3 py-2 rounded-md text-sm font-medium hover:bg-accent transition-colors"
                  >
                    <Layers className="h-4 w-4" />
                    <span>Malzemeler</span>
                  </Link>
                  <Link
                    href="/cuts"
                    prefetch={true}
                    className="flex items-center gap-1.5 lg:gap-2 px-2 lg:px-3 py-2 rounded-md text-sm font-medium hover:bg-accent transition-colors"
                  >
                    <Scissors className="h-4 w-4" />
                    <span>Geçmiş Kesimler</span>
                  </Link>
                </div>

                {/* Mobile Navigation */}
                <div className="flex md:hidden items-center gap-1">
                  <Link
                    href="/"
                    prefetch={true}
                    className="p-2 rounded-md hover:bg-accent transition-colors"
                    title="Dashboard"
                  >
                    <LayoutDashboard className="h-5 w-5" />
                  </Link>
                  <Link
                    href="/products"
                    prefetch={true}
                    className="p-2 rounded-md hover:bg-accent transition-colors"
                    title="Ürünler"
                  >
                    <Package className="h-5 w-5" />
                  </Link>
                  <Link
                    href="/materials"
                    prefetch={true}
                    className="p-2 rounded-md hover:bg-accent transition-colors"
                    title="Malzemeler"
                  >
                    <Layers className="h-5 w-5" />
                  </Link>
                  <Link
                    href="/cuts"
                    prefetch={true}
                    className="p-2 rounded-md hover:bg-accent transition-colors"
                    title="Geçmiş Kesimler"
                  >
                    <Scissors className="h-5 w-5" />
                  </Link>
                </div>
              </div>
            </div>
          </nav>

          {/* Main Content */}
          <main className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 lg:py-8">
            {children}
          </main>

          {/* Footer */}
          <footer className="border-t mt-auto">
            <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 text-center text-xs sm:text-sm text-muted-foreground">
              <div className="flex items-center justify-center gap-2 mb-2">
                <BrandLogo size="sm" showIcon={false} />
              </div>
              <p>© 2024 MeshSoft Cut. Tüm hakları saklıdır.</p>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
