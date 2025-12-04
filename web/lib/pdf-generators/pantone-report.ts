/**
 * @deprecated This file is deprecated. Use the PantoneReportButton component instead.
 * See: web/components/pdf/PantoneReportButton.tsx
 *
 * This legacy function remains for backward compatibility but will be removed in the future.
 * The new component uses client-side dynamic imports and properly configured Turkish fonts.
 */

import type { Pantone, Transaction } from '../types';
import { getMaterialLabel } from '../types';

export interface PantoneReportData {
  pantone: Pantone;
  transactions: Transaction[];
  includeChart?: boolean;
}

export async function generatePantoneReport(data: PantoneReportData): Promise<void> {
  // Only run on client
  if (typeof window === 'undefined') {
    console.error('PDF generation must run in browser');
    return;
  }

  const { pantone, transactions } = data;

  try {
    // Dynamic imports for pdfmake
    const pdfMakeModule = await import('pdfmake/build/pdfmake');
    const pdfFontsModule = await import('pdfmake/build/vfs_fonts');

    const pdfMake = pdfMakeModule.default;

    // Set up VFS with default fonts
    // vfs_fonts exports the vfs object directly
    (pdfMake as any).vfs = (pdfFontsModule as any).pdfMake?.vfs || pdfFontsModule;

    // Configure fonts to use Roboto (default in vfs_fonts.js)
    // Roboto supports Turkish characters (İ, ı, Ş, ş, Ğ, ğ, Ç, ç, Ö, ö, Ü, ü)
    pdfMake.fonts = {
      Roboto: {
        normal: 'Roboto-Regular.ttf',
        bold: 'Roboto-Medium.ttf',
        italics: 'Roboto-Italic.ttf',
        bolditalics: 'Roboto-MediumItalic.ttf'
      }
    };

    const docDefinition: any = {
    content: [
      // Header
      {
        text: 'Kumaş Stok Raporu',
        style: 'header',
        alignment: 'center',
      },
      {
        text: `Pantone: ${pantone.metadata.pantoneCode}${pantone.metadata.name ? ` - ${pantone.metadata.name}` : ''}`,
        style: 'subheader',
      },
      { text: `Tarih: ${new Date().toLocaleDateString('tr-TR')}`, margin: [0, 5] },
      { text: '\n' },

      // Totals Table
      {
        text: 'Toplamlar',
        style: 'sectionHeader',
      },
      {
        table: {
          headerRows: 1,
          widths: ['auto', 'auto', 'auto', 'auto', 'auto', 'auto', 'auto', 'auto'],
          body: [
            ['Malzeme', 'ALINAN', 'VERİLEN', 'GELEN', 'KESİLEN', 'Kalan', 'Açık', 'İhtiyaç'],
            ...Array.from(pantone.enabledMaterials).map(matId => {
              const totals = pantone.materials[matId];
              return [
                getMaterialLabel(matId),
                totals?.alinanKg.toFixed(3) || '0.000',
                totals?.verilenKg.toFixed(3) || '0.000',
                totals?.gelenKg.toFixed(3) || '0.000',
                totals?.kesilenKg.toFixed(3) || '0.000',
                totals?.kalanKg.toFixed(3) || '0.000',
                totals?.acikKg.toFixed(3) || '0.000',
                totals?.ihtiyacKg.toFixed(3) || '0.000',
              ];
            }),
            // Overall totals row
            [
              { text: 'Genel Toplam', bold: true },
              pantone.overallTotals.alinanKg.toFixed(3),
              pantone.overallTotals.verilenKg.toFixed(3),
              pantone.overallTotals.gelenKg.toFixed(3),
              pantone.overallTotals.kesilenKg.toFixed(3),
              pantone.overallTotals.kalanKg.toFixed(3),
              pantone.overallTotals.acikKg.toFixed(3),
              pantone.overallTotals.ihtiyacKg.toFixed(3),
            ],
          ],
        },
        layout: 'lightHorizontalLines',
      },
      { text: '\n' },

      // Movements Table (last 50 transactions)
      {
        text: 'Hareketler (Son 50)',
        style: 'sectionHeader',
      },
      {
        table: {
          headerRows: 1,
          widths: ['auto', 'auto', '*', 'auto'],
          body: [
            ['Tarih', 'Malzeme', 'Tür', 'Kg'],
            ...transactions
              .filter(tx => !tx.isDeleted)
              .slice(-50)
              .reverse()
              .map(tx => [
                new Date(tx.date).toLocaleDateString('tr-TR'),
                getMaterialLabel(tx.materialType),
                getTransactionLabel(tx.type),
                tx.kg.toFixed(3),
              ]),
          ],
        },
        layout: 'lightHorizontalLines',
        pageBreak: transactions.length > 30 ? 'after' : undefined,
      },
    ],
    styles: {
      header: { fontSize: 18, bold: true, margin: [0, 0, 0, 10] },
      subheader: { fontSize: 14, bold: true, margin: [0, 5, 0, 5] },
      sectionHeader: { fontSize: 12, bold: true, margin: [0, 10, 0, 5] },
    },
    defaultStyle: {
      fontSize: 10,
      font: 'Roboto',
    },
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [40, 60, 40, 60],
  };

  const filename = `${pantone.metadata.pantoneCode}_Rapor_${new Date().toISOString().split('T')[0]}.pdf`;
  pdfMake.createPdf(docDefinition).download(filename);
  } catch (error: any) {
    console.error('PDF generation failed:', error);
    throw error;
  }
}

function getTransactionLabel(type: string): string {
  const labels: Record<string, string> = {
    ALINAN: 'Alınan (müşteri talebi)',
    VERILEN: 'Verilen (kumaşçıya sipariş)',
    GELEN: 'Gelen',
    KESILEN: 'Kesilen',
  };
  return labels[type] || type;
}
