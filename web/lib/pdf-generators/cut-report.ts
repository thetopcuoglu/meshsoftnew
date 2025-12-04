/**
 * @deprecated This file is deprecated. Use the CutReportButton component instead.
 * See: web/components/pdf/CutReportButton.tsx
 *
 * This legacy function remains for backward compatibility but will be removed in the future.
 * The new component uses client-side dynamic imports and properly configured Turkish fonts.
 */

import type { CutBatch, Pantone } from '../types';
import { getMaterialLabel } from '../types';

export interface CutReportData {
  pantone: Pantone;
  batch: CutBatch;
}

export async function generateCutReport(data: CutReportData): Promise<void> {
  // Only run on client
  if (typeof window === 'undefined') {
    console.error('PDF generation must run in browser');
    return;
  }

  const { pantone, batch } = data;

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
        text: 'Kesim Raporu',
        style: 'header',
        alignment: 'center',
      },
      {
        text: `Pantone: ${pantone.metadata.pantoneCode}${pantone.metadata.name ? ` - ${pantone.metadata.name}` : ''}`,
        style: 'subheader',
      },
      {
        text: `Ürün: ${batch.productName}`,
        style: 'subheader',
      },
      {
        text: `Tarih: ${new Date(batch.createdAt).toLocaleString('tr-TR')}`,
        margin: [0, 5],
      },
      { text: '\n' },

      // Summary
      {
        text: 'Özet',
        style: 'sectionHeader',
      },
      {
        ul: [
          `İstenen Adet: ${batch.qtyRequested}`,
          `Darboğaz Malzeme: ${getMaterialLabel(batch.bottleneck)}`,
          `Kesim ID: ${batch.id}`,
        ],
        margin: [0, 0, 0, 10],
      },
      { text: '\n' },

      // Detail Table
      {
        text: 'Malzeme Detayları',
        style: 'sectionHeader',
      },
      {
        table: {
          headerRows: 1,
          widths: ['*', 'auto', 'auto', 'auto', 'auto'],
          body: [
            ['Malzeme', 'Kalan (önce)', 'Gerekli (kg)', 'Uygulanan (kg)', 'Kalan (sonra)'],
            ...batch.perMaterial.map(mat => {
              const isManuallyEdited = Math.abs(mat.kgApplied - mat.kgAuto) > 0.001;
              return [
                getMaterialLabel(mat.materialId) + (mat.materialId === batch.bottleneck ? ' *' : ''),
                mat.remainingBefore.toFixed(3),
                mat.kgAuto.toFixed(3),
                {
                  text: mat.kgApplied.toFixed(3),
                  bold: isManuallyEdited,
                  italics: isManuallyEdited,
                },
                mat.remainingAfter.toFixed(3),
              ];
            }),
          ],
        },
        layout: 'lightHorizontalLines',
      },
      { text: '\n' },

      // Notes
      {
        text: 'Notlar:',
        style: 'notes',
      },
      {
        ul: [
          '* Darboğaz malzemeyi gösterir',
          'Kalın ve italik değerler manuel olarak ayarlanmıştır',
          'Tüm değerler kilogram (kg) cinsindendir',
        ],
        style: 'notes',
      },
    ],
    styles: {
      header: { fontSize: 18, bold: true, margin: [0, 0, 0, 10] },
      subheader: { fontSize: 14, bold: true, margin: [0, 5, 0, 5] },
      sectionHeader: { fontSize: 12, bold: true, margin: [0, 10, 0, 5] },
      notes: { fontSize: 9, color: '#666', margin: [0, 5, 0, 2] },
    },
    defaultStyle: {
      fontSize: 10,
      font: 'Roboto',
    },
    pageSize: 'A4',
    pageMargins: [40, 60, 40, 60],
  };

  const safeProductName = batch.productName.replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `${pantone.metadata.pantoneCode}_${safeProductName}_Kesim_${new Date().toISOString().split('T')[0]}.pdf`;
  pdfMake.createPdf(docDefinition).download(filename);
  } catch (error: any) {
    console.error('PDF generation failed:', error);
    throw error;
  }
}
