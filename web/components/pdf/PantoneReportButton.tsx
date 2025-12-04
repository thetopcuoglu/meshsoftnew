"use client";

import { Button } from "@/components/ui/button";
import { FileDown } from "lucide-react";
import type { Pantone, Transaction, Product } from "@/lib/types";
import { getMaterialLabel } from "@/lib/types";
import { useState } from "react";
import { getAllProducts } from "@/lib/repositories/firestore-repository";
import { maxPiecesFromRemaining, type MaxPiecesResult } from "@/lib/math-bridge";

export interface PantoneReportButtonProps {
  pantone: Pantone;
  transactions: Transaction[];
}

export function PantoneReportButton({ pantone, transactions }: PantoneReportButtonProps) {
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGeneratePDF = async () => {
    // Only run on client
    if (typeof window === "undefined") {
      console.error("PDF generation must run in browser");
      return;
    }

    setIsGenerating(true);
    try {
      // Fetch all products for capacity calculation
      const products = await getAllProducts();

      // Calculate max pieces for each product from remaining stock
      const productCapacities = products
        .map((product) => {
          const result = maxPiecesFromRemaining(pantone, product);
          if ("error" in result) {
            return null; // Skip products with errors (e.g., missing materials)
          }
          return {
            product,
            capacity: result,
          };
        })
        .filter((item): item is { product: Product; capacity: MaxPiecesResult } => item !== null)
        .filter((item) => item.capacity.pieces > 0) // Only show products that can be produced
        .sort((a, b) => b.capacity.pieces - a.capacity.pieces); // Sort by capacity descending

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

      // Build Toplamlar table body - clean and professional
      const totalsBody = [
        // Header row - clear and readable
        [
          { text: "Malzeme", style: "tableHeader", fontSize: 9 },
          { text: "Alınan", style: "tableHeader", alignment: "right", fontSize: 9 },
          { text: "Verilen", style: "tableHeader", alignment: "right", fontSize: 9 },
          { text: "Gelen", style: "tableHeader", alignment: "right", fontSize: 9 },
          { text: "Kesilen", style: "tableHeader", alignment: "right", fontSize: 9 },
          { text: "Kalan", style: "tableHeader", alignment: "right", fontSize: 9 },
          { text: "Açık", style: "tableHeader", alignment: "right", fontSize: 9 },
          { text: "İhtiyaç", style: "tableHeader", alignment: "right", fontSize: 9 },
        ],
        // Data rows - clean styling with subtle highlights
        ...Array.from(pantone.enabledMaterials).map((matId, index) => {
          const totals = pantone.materials[matId];
          const kalan = totals?.kalanKg || 0;
          const acik = totals?.acikKg || 0;
          const isEven = index % 2 === 0;
          const rowColor = isEven ? "#fafafa" : "#ffffff";

          return [
            { 
              text: getMaterialLabel(matId), 
              fillColor: rowColor,
              fontSize: 9,
              bold: true,
              color: "#1e293b"
            },
            { 
              text: (totals?.alinanKg || 0).toFixed(2), 
              alignment: "right", 
              fillColor: rowColor,
              fontSize: 9,
              color: "#475569"
            },
            { 
              text: (totals?.verilenKg || 0).toFixed(2), 
              alignment: "right", 
              fillColor: rowColor,
              fontSize: 9,
              color: "#475569"
            },
            { 
              text: (totals?.gelenKg || 0).toFixed(2), 
              alignment: "right", 
              fillColor: rowColor,
              fontSize: 9,
              color: "#059669",
              bold: true
            },
            { 
              text: (totals?.kesilenKg || 0).toFixed(2), 
              alignment: "right", 
              fillColor: rowColor,
              fontSize: 9,
              color: "#dc2626"
            },
            {
              text: kalan.toFixed(2),
              alignment: "right",
              fillColor: kalan > 0 ? "#ecfdf5" : rowColor,
              fontSize: 9,
              color: kalan > 0 ? "#059669" : "#64748b",
              bold: kalan > 0
            },
            {
              text: acik > 0 ? acik.toFixed(2) : "-",
              alignment: "right",
              fillColor: acik > 0 ? "#fef2f2" : rowColor,
              fontSize: 9,
              color: acik > 0 ? "#dc2626" : "#9ca3af"
            },
            { 
              text: (totals?.ihtiyacKg || 0).toFixed(2), 
              alignment: "right", 
              fillColor: rowColor,
              fontSize: 9,
              color: "#475569"
            },
          ];
        }),
        // Overall totals row - prominent separator
        [
          { 
            text: "TOPLAM", 
            bold: true, 
            fillColor: "#f1f5f9",
            fontSize: 10,
            color: "#0f172a"
          },
          { 
            text: pantone.overallTotals.alinanKg.toFixed(2), 
            alignment: "right", 
            bold: true, 
            fillColor: "#f1f5f9",
            fontSize: 10,
            color: "#475569"
          },
          { 
            text: pantone.overallTotals.verilenKg.toFixed(2), 
            alignment: "right", 
            bold: true, 
            fillColor: "#f1f5f9",
            fontSize: 10,
            color: "#475569"
          },
          { 
            text: pantone.overallTotals.gelenKg.toFixed(2), 
            alignment: "right", 
            bold: true, 
            fillColor: "#f1f5f9",
            fontSize: 10,
            color: "#059669"
          },
          { 
            text: pantone.overallTotals.kesilenKg.toFixed(2), 
            alignment: "right", 
            bold: true, 
            fillColor: "#f1f5f9",
            fontSize: 10,
            color: "#dc2626"
          },
          { 
            text: pantone.overallTotals.kalanKg.toFixed(2), 
            alignment: "right", 
            bold: true, 
            fillColor: "#f1f5f9",
            fontSize: 10,
            color: pantone.overallTotals.kalanKg > 0 ? "#059669" : "#64748b"
          },
          { 
            text: pantone.overallTotals.acikKg > 0 ? pantone.overallTotals.acikKg.toFixed(2) : "-", 
            alignment: "right", 
            bold: true, 
            fillColor: "#f1f5f9",
            fontSize: 10,
            color: pantone.overallTotals.acikKg > 0 ? "#dc2626" : "#9ca3af"
          },
          { 
            text: pantone.overallTotals.ihtiyacKg.toFixed(2), 
            alignment: "right", 
            bold: true, 
            fillColor: "#f1f5f9",
            fontSize: 10,
            color: "#475569"
          },
        ],
      ];

      // Build Hareketler table body - clean and professional
      const movementsBody = [
        // Header row - clear and readable
        [
          { text: "Tarih", style: "tableHeader", fontSize: 9 },
          { text: "Malzeme", style: "tableHeader", fontSize: 9 },
          { text: "Tür", style: "tableHeader", fontSize: 9 },
          { text: "Kg", style: "tableHeader", alignment: "right", fontSize: 9 },
        ],
        // Data rows - clean styling with subtle highlights
        ...transactions
          .filter((tx) => !tx.isDeleted)
          .slice(-50)
          .reverse()
          .map((tx, index) => {
            const typeLabel = getTransactionLabel(tx.type);
            const isEven = index % 2 === 0;
            const rowColor = isEven ? "#fafafa" : "#ffffff";
            
            let typeColor = "#475569"; // default gray
            if (tx.type === "GELEN") {
              typeColor = "#059669"; // green
            } else if (tx.type === "ALINAN" || tx.type === "VERILEN") {
              typeColor = "#2563eb"; // blue
            } else if (tx.type === "KESILEN") {
              typeColor = "#dc2626"; // red
            }

            return [
              {
                text: new Date(tx.date).toLocaleDateString("tr-TR"),
                fillColor: rowColor,
                fontSize: 9,
                color: "#475569"
              },
              {
                text: getMaterialLabel(tx.materialType),
                fillColor: rowColor,
                fontSize: 9,
                color: "#1e293b",
                bold: true
              },
              {
                text: typeLabel,
                fillColor: rowColor,
                fontSize: 9,
                color: typeColor
              },
              {
                text: tx.kg.toFixed(2),
                alignment: "right",
                fillColor: rowColor,
                fontSize: 9,
                color: "#475569"
              },
            ];
          }),
      ];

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
                          { text: " - Pantone Raporu", style: "headerTitle", color: "#1e293b" },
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
                        text: `Tarih: ${new Date().toLocaleDateString("tr-TR")}`,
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
                  { text: "Tarih", style: "metaLabel" },
                  { text: new Date().toLocaleDateString("tr-TR"), style: "metaValue" },
                ],
              },
              {
                stack: [
                  { text: "Renk", style: "metaLabel" },
                  { text: pantone.metadata.name || "-", style: "metaValue", margin: [0, 0, 0, 8] },
                  { text: "Oluşturan", style: "metaLabel" },
                  { text: "Sistem", style: "metaValue" },
                ],
              },
            ],
            columnGap: 20,
            margin: [0, 0, 0, 20],
          },

          // Totals section - keep title and table together
          {
            stack: [
              {
                text: "Toplamlar",
                style: "sectionTitle",
                margin: [0, 10, 0, 8],
              },
              {
                table: {
                  headerRows: 1,
                  widths: ["*", "auto", "auto", "auto", "auto", "auto", "auto", "auto"],
                  body: totalsBody,
                  dontBreakRows: true,
                },
                layout: {
                  hLineWidth: (i: number) => {
                    if (i === 0 || i === totalsBody.length) return 1; // Top and bottom borders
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

          // Movements section - keep title and table together
          {
            stack: [
              {
                text: "Hareketler (Son 50)",
                style: "sectionTitle",
                margin: [0, 10, 0, 8],
              },
              {
                table: {
                  headerRows: 1,
                  widths: ["auto", "auto", "*", "auto"],
                  body: movementsBody,
                  dontBreakRows: true,
                },
                layout: {
                  hLineWidth: (i: number) => {
                    if (i === 0 || i === movementsBody.length) return 1; // Top and bottom borders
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
              },
            ],
            unbreakable: false,
            keepTogether: true,
          },

          // Product Capacity Section - keep title and table together
          ...(productCapacities.length > 0
            ? [
                {
                  stack: [
                    { text: "\n" },
                    {
                      text: "Elde Kalan Kumaştan Üretilebilecek Ürünler",
                      style: "sectionTitle",
                      margin: [0, 20, 0, 8],
                    },
                    {
                      table: {
                        headerRows: 1,
                        widths: ["*", "auto", "auto", "auto"],
                        body: [
                          // Header row - clear and readable
                          [
                            { text: "Ürün Adı", style: "tableHeader", fontSize: 9 },
                            { text: "Maksimum Adet", style: "tableHeader", alignment: "right", fontSize: 9 },
                            { text: "Darboğaz", style: "tableHeader", alignment: "center", fontSize: 9 },
                            { text: "Detay", style: "tableHeader", alignment: "center", fontSize: 9 },
                          ],
                          // Data rows - clean styling with subtle highlights
                          ...productCapacities.map((item, index) => {
                            const { product, capacity } = item;
                            const isEven = index % 2 === 0;
                            const rowColor = isEven ? "#fafafa" : "#ffffff";
                            
                            return [
                              {
                                text: product.name,
                                fillColor: rowColor,
                                fontSize: 9,
                                bold: true,
                                color: "#1e293b"
                              },
                              {
                                text: `${capacity.pieces.toLocaleString("tr-TR")} adet`,
                                alignment: "right",
                                fillColor: rowColor,
                                fontSize: 9,
                                color: "#059669",
                                bold: true,
                              },
                              {
                                text: getMaterialLabel(capacity.bottleneck),
                                alignment: "center",
                                fillColor: rowColor,
                                fontSize: 9,
                                color: "#dc2626",
                              },
                              {
                                text: capacity.breakdown
                                  .map(
                                    (bd) =>
                                      `${getMaterialLabel(bd.materialType)}: ${bd.pieces} adet`
                                  )
                                  .join("\n"),
                                alignment: "left",
                                fillColor: rowColor,
                                fontSize: 8,
                                color: "#64748b",
                                margin: [4, 4, 4, 4],
                              },
                            ];
                          }),
                        ],
                        dontBreakRows: true,
                      },
                      layout: {
                        hLineWidth: (i: number) => {
                          if (i === 0 || i === productCapacities.length + 1) return 1; // Top and bottom borders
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
              ]
            : []),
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

      const filename = `${pantone.metadata.pantoneCode}_Rapor_${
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
    <Button variant="outline" onClick={handleGeneratePDF} disabled={isGenerating}>
      <FileDown className="h-4 w-4 mr-2" />
      {isGenerating ? "PDF Hazırlanıyor..." : "PDF Rapor"}
    </Button>
  );
}

function getTransactionLabel(type: string): string {
  const labels: Record<string, string> = {
    ALINAN: "Alınan (müşteri talebi)",
    VERILEN: "Verilen (kumaşçıya sipariş)",
    GELEN: "Gelen",
    KESILEN: "Kesilen",
  };
  return labels[type] || type;
}
