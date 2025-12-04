"use client";

import { Button } from "@/components/ui/button";
import { FileDown } from "lucide-react";
import type { CutBatch, Pantone } from "@/lib/types";
import { getMaterialLabel } from "@/lib/types";
import { useState } from "react";
import { getProductById, getTransactionsByFabric } from "@/lib/repositories/firestore-repository";

export interface CutReportButtonProps {
  pantone: Pantone;
  batch: CutBatch;
  size?: "default" | "sm" | "lg" | "icon";
}

export function CutReportButton({ pantone, batch, size = "sm" }: CutReportButtonProps) {
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGeneratePDF = async () => {
    // Only run on client
    if (typeof window === "undefined") {
      console.error("PDF generation must run in browser");
      return;
    }

    setIsGenerating(true);
    try {
      // Fetch product and transactions for detailed information
      const [product, allTransactions] = await Promise.all([
        getProductById(batch.productId),
        getTransactionsByFabric(pantone.id),
      ]);

      // Filter transactions for this batch
      const batchTransactions = allTransactions.filter(
        (tx) => tx.batchId === batch.id && !tx.isDeleted && tx.type === "KESILEN"
      );

      // Calculate pieces per material from transactions
      const materialPiecesMap = new Map<string, number>();
      batchTransactions.forEach((tx) => {
        if (tx.pieces !== undefined) {
          const current = materialPiecesMap.get(tx.materialType) || 0;
          materialPiecesMap.set(tx.materialType, Math.max(current, tx.pieces));
        }
      });

      // Calculate total pieces (minimum across all materials - bottleneck)
      let totalPieces = Infinity;
      if (product) {
        for (const mat of batch.perMaterial) {
          const pieces = materialPiecesMap.get(mat.materialId);
          if (pieces !== undefined && pieces < totalPieces) {
            totalPieces = pieces;
          }
        }
      }
      const actualPieces = totalPieces === Infinity ? batch.qtyRequested : totalPieces;

      // Calculate total kg used
      const totalKgUsed = batch.perMaterial.reduce((sum, mat) => sum + mat.kgApplied, 0);

      // Dynamic imports for pdfmake
      const pdfMakeModule = await import("pdfmake/build/pdfmake");
      const pdfFontsModule = await import("pdfmake/build/vfs_fonts");

      const pdfMake = pdfMakeModule.default;

      // Set up VFS with default fonts
      // vfs_fonts exports the vfs object directly
      (pdfMake as any).vfs = (pdfFontsModule as any).pdfMake?.vfs || pdfFontsModule;

      // Configure fonts to use Roboto (default in vfs_fonts.js)
      // Roboto supports Turkish characters (İ, ı, Ş, ş, Ğ, ğ, Ç, ç, Ö, ö, Ü, ü)
      pdfMake.fonts = {
        Roboto: {
          normal: "Roboto-Regular.ttf",
          bold: "Roboto-Medium.ttf",
          italics: "Roboto-Italic.ttf",
          bolditalics: "Roboto-MediumItalic.ttf"
        }
      };

      const docDefinition: any = {
        content: [
          // Top header band - clean and professional
          {
            table: {
              widths: ["*"],
              body: [
                [
                  {
                    stack: [
                      {
                        text: [
                          { text: "MeshSoft ", style: "headerTitle", color: "#4f46e5" },
                          { text: "Cut", style: "headerTitle", color: "#1e293b" },
                          { text: " - Kesim Raporu", style: "headerTitle", color: "#1e293b" },
                        ],
                        alignment: "center",
                        margin: [0, 0, 0, 4],
                      },
                      {
                        text: `${pantone.metadata.pantoneCode}${
                          pantone.metadata.name ? ` - ${pantone.metadata.name}` : ""
                        }`,
                        style: "headerSubtitle",
                        alignment: "center",
                        margin: [0, 0, 0, 2],
                      },
                      {
                        text: `Ürün: ${batch.productName} | Tarih: ${new Date(batch.createdAt).toLocaleDateString("tr-TR")}`,
                        style: "headerDate",
                        alignment: "center",
                      },
                    ],
                    fillColor: "#f8fafc",
                    margin: [15, 12, 15, 12],
                    border: [false, false, false, false],
                  },
                ],
              ],
            },
            layout: {
              hLineWidth: () => 0,
              vLineWidth: () => 0,
              paddingBottom: () => 0,
            },
            margin: [0, 0, 0, 20],
          },

          // Meta section (2 columns) - clean styling
          {
            columns: [
              {
                stack: [
                  { text: "Pantone Kodu", style: "metaLabel" },
                  { text: pantone.metadata.pantoneCode, style: "metaValue", margin: [0, 0, 0, 8] },
                  { text: "Ürün", style: "metaLabel" },
                  { text: batch.productName, style: "metaValue" },
                ],
              },
              {
                stack: [
                  { text: "Renk", style: "metaLabel" },
                  { text: pantone.metadata.name || "-", style: "metaValue", margin: [0, 0, 0, 8] },
                  { text: "Tarih", style: "metaLabel" },
                  { text: new Date(batch.createdAt).toLocaleString("tr-TR"), style: "metaValue" },
                ],
              },
            ],
            columnGap: 20,
            margin: [0, 0, 0, 20],
          },

          // Summary section - keep title and content together
          {
            stack: [
              {
                text: "Özet",
                style: "sectionTitle",
                margin: [0, 10, 0, 8],
              },
              {
                table: {
                  widths: ["*", "*", "*", "*"],
                  body: [
                    [
                      { text: "İstenen Adet", style: "summaryHeader", fontSize: 9 },
                      { text: "Kesilen Adet", style: "summaryHeader", fontSize: 9 },
                      { text: "Darboğaz Malzeme", style: "summaryHeader", fontSize: 9 },
                      { text: "Toplam Kullanılan", style: "summaryHeader", fontSize: 9 },
                    ],
                    [
                      {
                        text: `${batch.qtyRequested} adet`,
                        fillColor: "#fafafa",
                        fontSize: 10,
                        color: "#1e293b",
                        bold: true,
                      },
                      {
                        text: `${actualPieces} adet`,
                        fillColor: "#fafafa",
                        fontSize: 10,
                        color: actualPieces === batch.qtyRequested ? "#059669" : "#dc2626",
                        bold: true,
                      },
                      {
                        text: getMaterialLabel(batch.bottleneck),
                        fillColor: "#fafafa",
                        fontSize: 10,
                        color: "#dc2626",
                        bold: true,
                      },
                      {
                        text: `${totalKgUsed.toFixed(2)} kg`,
                        fillColor: "#fafafa",
                        fontSize: 10,
                        color: "#1e293b",
                        bold: true,
                      },
                    ],
                  ],
                },
                layout: {
                  hLineWidth: (i: number) => (i === 0 || i === 2 ? 1 : 0.5),
                  vLineWidth: () => 0.5,
                  hLineColor: () => "#e2e8f0",
                  vLineColor: () => "#e2e8f0",
                  paddingLeft: () => 10,
                  paddingRight: () => 10,
                  paddingTop: () => 7,
                  paddingBottom: () => 7,
                },
                margin: [0, 0, 0, 20],
              },
            ],
            unbreakable: false,
            keepTogether: true,
          },

          // Detail Table section - keep title and table together
          {
            stack: [
              {
                text: "Malzeme Detayları",
                style: "sectionTitle",
                margin: [0, 10, 0, 8],
              },
              {
                table: {
                  headerRows: 1,
                  widths: ["*", "auto", "auto", "auto", "auto", "auto"],
                  body: [
                    // Header row
                    [
                      { text: "Malzeme", style: "tableHeader", fontSize: 9 },
                      { text: "Kalan (önce)", style: "tableHeader", alignment: "right", fontSize: 9 },
                      { text: "Gerekli (kg)", style: "tableHeader", alignment: "right", fontSize: 9 },
                      { text: "Uygulanan (kg)", style: "tableHeader", alignment: "right", fontSize: 9 },
                      { text: "Kalan (sonra)", style: "tableHeader", alignment: "right", fontSize: 9 },
                      { text: "Adet", style: "tableHeader", alignment: "right", fontSize: 9 },
                    ],
                    // Data rows
                    ...batch.perMaterial.map((mat, index) => {
                      const isManuallyEdited = Math.abs(mat.kgApplied - mat.kgAuto) > 0.001;
                      const isBottleneck = mat.materialId === batch.bottleneck;
                      const isEven = index % 2 === 0;
                      const rowColor = isEven ? "#fafafa" : "#ffffff";
                      const pieces = materialPiecesMap.get(mat.materialId);

                      return [
                        {
                          text:
                            getMaterialLabel(mat.materialId) + (isBottleneck ? " *" : ""),
                          fillColor: rowColor,
                          fontSize: 9,
                          bold: true,
                          color: "#1e293b",
                        },
                        {
                          text: mat.remainingBefore.toFixed(2),
                          alignment: "right",
                          fillColor: rowColor,
                          fontSize: 9,
                          color: "#475569",
                        },
                        {
                          text: mat.kgAuto.toFixed(2),
                          alignment: "right",
                          fillColor: rowColor,
                          fontSize: 9,
                          color: "#475569",
                        },
                        {
                          text: mat.kgApplied.toFixed(2),
                          alignment: "right",
                          fillColor: rowColor,
                          fontSize: 9,
                          color: isManuallyEdited ? "#dc2626" : "#475569",
                          bold: isManuallyEdited,
                          italics: isManuallyEdited,
                        },
                        {
                          text: mat.remainingAfter.toFixed(2),
                          alignment: "right",
                          fillColor: rowColor,
                          fontSize: 9,
                          color: mat.remainingAfter > 0 ? "#059669" : "#64748b",
                          bold: mat.remainingAfter > 0,
                        },
                        {
                          text: pieces !== undefined ? `${pieces} adet` : "-",
                          alignment: "right",
                          fillColor: rowColor,
                          fontSize: 9,
                          color: pieces !== undefined ? "#059669" : "#9ca3af",
                          bold: pieces !== undefined,
                        },
                      ];
                    }),
                  ],
                  dontBreakRows: true,
                },
                layout: {
                  hLineWidth: (i: number) => {
                    if (i === 0 || i === batch.perMaterial.length + 1) return 1; // Top and bottom borders
                    return 0.5; // Inner borders
                  },
                  vLineWidth: () => 0.5,
                  hLineColor: () => "#e2e8f0",
                  vLineColor: () => "#e2e8f0",
                  paddingLeft: () => 10,
                  paddingRight: () => 10,
                  paddingTop: () => 7,
                  paddingBottom: () => 7,
                },
                margin: [0, 0, 0, 20],
              },
            ],
            unbreakable: false,
            keepTogether: true,
          },

          // Notes section
          {
            stack: [
              {
                text: "Notlar",
                style: "sectionTitle",
                margin: [0, 10, 0, 8],
              },
              {
                ul: [
                  "* Darboğaz malzemeyi gösterir",
                  "Kalın ve italik değerler manuel olarak ayarlanmıştır",
                  "Tüm değerler kilogram (kg) cinsindendir",
                  actualPieces !== batch.qtyRequested
                    ? `İstenen: ${batch.qtyRequested} adet, Kesilen: ${actualPieces} adet (Darboğaz nedeniyle)`
                    : null,
                ].filter(Boolean),
                style: "notes",
                margin: [0, 0, 0, 20],
              },
            ],
            unbreakable: false,
            keepTogether: true,
          },
        ],
        styles: {
          headerTitle: {
            fontSize: 20,
            bold: true,
            color: "#0f172a",
          },
          headerSubtitle: {
            fontSize: 14,
            bold: true,
            color: "#334155",
          },
          headerDate: {
            fontSize: 9,
            color: "#64748b",
          },
          metaLabel: {
            fontSize: 8,
            color: "#64748b",
            bold: true,
          },
          metaValue: {
            fontSize: 10,
            color: "#1e293b",
          },
          sectionTitle: {
            fontSize: 12,
            bold: true,
            color: "#1e293b",
          },
          tableHeader: {
            fillColor: "#111827",
            color: "#ffffff",
            bold: true,
            fontSize: 9,
          },
          summaryHeader: {
            fillColor: "#111827",
            color: "#ffffff",
            bold: true,
          },
          notes: {
            fontSize: 9,
            color: "#64748b",
            margin: [0, 5, 0, 2],
          },
        },
        defaultStyle: {
          fontSize: 9,
          font: "Roboto",
        },
        pageSize: "A4",
        pageOrientation: "portrait",
        pageMargins: [40, 20, 40, 50],
        footer: (currentPage: number, pageCount: number) => {
          return {
            text: `Sayfa ${currentPage} / ${pageCount}`,
            alignment: "center",
            fontSize: 8,
            color: "#9ca3af",
            margin: [0, 10, 0, 0],
          };
        },
      };

      const safeProductName = batch.productName.replace(/[^a-zA-Z0-9]/g, "_");
      const filename = `${pantone.metadata.pantoneCode}_${safeProductName}_Kesim_${
        new Date().toISOString().split("T")[0]
      }.pdf`;

      pdfMake.createPdf(docDefinition).download(filename);
    } catch (error: any) {
      console.error("PDF generation failed:", error);
      alert("PDF oluşturulamadı: " + error.message);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Button variant="outline" size={size} onClick={handleGeneratePDF} disabled={isGenerating}>
      <FileDown className="h-4 w-4 mr-2" />
      {isGenerating ? "PDF Hazırlanıyor..." : "PDF İndir"}
    </Button>
  );
}
