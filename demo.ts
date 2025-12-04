/**
 * Demo script showcasing textile stock management library.
 * Seeds data, processes transactions, computes totals, and calculates production capacity.
 */

import { createPantone, enableMaterials, recordTransaction, recomputePantoneTotals } from "./math.js";
import { createProduct, computePiecesForProduct } from "./products.js";
import { repo } from "./repo.memory.js";
import { MaterialType, Transaction } from "./types.js";

// Utility to print a divider
function divider(title: string) {
  console.log("\n" + "=".repeat(60));
  console.log(title);
  console.log("=".repeat(60));
}

// Utility to print material totals
function printMaterialTotals(pantone: any, materialType: MaterialType) {
  const totals = pantone.materials[materialType];
  if (!totals) {
    console.log(`  ${materialType}: NOT ENABLED`);
    return;
  }

  console.log(`\n  ${materialType.toUpperCase()}:`);
  console.log(`    Alınan (müşteri talebi):      ${totals.alinanKg.toFixed(2)} kg`);
  console.log(`    Verilen (kumaşçıya sipariş):  ${totals.verilenKg.toFixed(2)} kg`);
  console.log(`    Gelen:                        ${totals.gelenKg.toFixed(2)} kg`);
  console.log(`    Kesilen:                      ${totals.kesilenKg.toFixed(2)} kg`);
  console.log(`    ─────────────────────────────────────────────────────`);
  console.log(`    Kalan:                        ${totals.kalanKg.toFixed(2)} kg`);
  console.log(`    Açık:                         ${totals.acikKg.toFixed(2)} kg`);
  console.log(`    İhtiyaç:                      ${totals.ihtiyacKg.toFixed(2)} kg`);
}

async function main() {
  console.log("🧵 Textile Stock Management Demo\n");

  // Clear any existing data
  repo.clear();

  divider("1. CREATE PANTONE");
  let pantone = createPantone("P001", {
    pantoneCode: "19-4052",
    name: "Classic Blue",
    colorHex: "#0f4c81",
  });

  console.log(`Created Pantone: ${pantone.metadata.pantoneCode} (${pantone.metadata.name})`);
  console.log(`Color: ${pantone.metadata.colorHex}`);

  divider("2. ENABLE MATERIALS");
  pantone = enableMaterials(pantone, ["suprem", "ikiIplik", "ribana"]);
  console.log(`Enabled materials: ${Array.from(pantone.enabledMaterials).join(", ")}`);
  repo.savePantone(pantone);

  divider("3. RECORD TRANSACTIONS");

  // Helper to record and save transaction
  let txCounter = 1;
  function addTransaction(
    materialType: MaterialType,
    type: "ALINAN" | "VERILEN" | "GELEN" | "KESILEN",
    kg: number,
    description: string
  ) {
    const tx: Transaction = {
      id: `TX${String(txCounter++).padStart(3, "0")}`,
      fabricId: pantone.id,
      materialType,
      type,
      kg,
      date: new Date(),
    };

    const result = recordTransaction(pantone, tx);
    if (result.success) {
      pantone = result.data;
      repo.saveTransaction(tx);
      console.log(`✓ ${description}: ${kg} kg (${materialType})`);

      if (result.warnings) {
        result.warnings.forEach((w) => console.log(`  ⚠️  ${w}`));
      }
    } else {
      console.log(`✗ Failed: ${result.errors.map((e) => e.message).join(", ")}`);
    }
  }

  console.log("\nSuprem transactions:");
  addTransaction("suprem", "ALINAN", 100, "Alınan (müşteri talebi): suprem");
  addTransaction("suprem", "VERILEN", 80, "Verilen (kumaşçıya sipariş): suprem");
  addTransaction("suprem", "GELEN", 75, "Gelen: suprem");
  addTransaction("suprem", "KESILEN", 50, "Kesilen: suprem");

  console.log("\nİki İplik transactions:");
  addTransaction("ikiIplik", "ALINAN", 150, "Alınan (müşteri talebi): iki iplik");
  addTransaction("ikiIplik", "VERILEN", 120, "Verilen (kumaşçıya sipariş): iki iplik");
  addTransaction("ikiIplik", "GELEN", 130, "Gelen: iki iplik");
  addTransaction("ikiIplik", "KESILEN", 100, "Kesilen: iki iplik");

  console.log("\nRibana transactions:");
  addTransaction("ribana", "ALINAN", 80, "Alınan (müşteri talebi): ribana");
  addTransaction("ribana", "VERILEN", 60, "Verilen (kumaşçıya sipariş): ribana");
  addTransaction("ribana", "GELEN", 45, "Gelen: ribana (partial)");
  addTransaction("ribana", "KESILEN", 40, "Kesilen: ribana");

  // Example of KESILEN > GELEN (should show warning)
  console.log("\nAttempting to cut more than received:");
  addTransaction("ribana", "KESILEN", 10, "Kesilen: ribana (exceeds received)");

  // Save final pantone state
  repo.savePantone(pantone);

  divider("4. PER-MATERIAL TOTALS");
  printMaterialTotals(pantone, "suprem");
  printMaterialTotals(pantone, "ikiIplik");
  printMaterialTotals(pantone, "ribana");

  divider("5. OVERALL TOTALS (Sum Across All Materials)");
  const overall = pantone.overallTotals;
  console.log(`\n  Alınan (müşteri talebi):      ${overall.alinanKg.toFixed(2)} kg`);
  console.log(`  Verilen (kumaşçıya sipariş):  ${overall.verilenKg.toFixed(2)} kg`);
  console.log(`  Gelen:                        ${overall.gelenKg.toFixed(2)} kg`);
  console.log(`  Kesilen:                      ${overall.kesilenKg.toFixed(2)} kg`);
  console.log(`  ─────────────────────────────────────────────────────`);
  console.log(`  Kalan:                        ${overall.kalanKg.toFixed(2)} kg`);
  console.log(`  Açık:                         ${overall.acikKg.toFixed(2)} kg`);
  console.log(`  İhtiyaç:                      ${overall.ihtiyacKg.toFixed(2)} kg`);

  divider("6. CREATE PRODUCT (BOM)");
  const productResult = createProduct("PRD001", "Çocuk Takım", [
    {
      materialId: "suprem",
      gramsPerPiece: 200,
      wastePct: 10,
    },
    {
      materialId: "ikiIplik",
      gramsPerPiece: 150,
      wastePct: 5,
    },
    {
      materialId: "ribana",
      gramsPerPiece: 50,
      wastePct: 8,
    },
  ]);

  if (!productResult.success) {
    console.log("Failed to create product:", productResult.errors);
    return;
  }

  const product = productResult.data;
  repo.saveProduct(product);
  console.log(`\nCreated product: ${product.name}`);
  console.log("Components:");
  product.components.forEach((c) => {
    console.log(
      `  - ${c.materialId}: ${c.gramsPerPiece}g/piece, ${c.wastePct}% waste`
    );
  });

  divider("7. COMPUTE PRODUCTION CAPACITY");
  const piecesResult = computePiecesForProduct(pantone, product);

  if (!piecesResult.success) {
    console.log("Failed to compute pieces:", piecesResult.errors);
    return;
  }

  const calculation = piecesResult.data;
  console.log(`\n🎯 Can produce: ${calculation.pieces} pieces of "${product.name}"`);
  console.log(`🔴 Bottleneck material: ${calculation.bottleneck}`);

  console.log("\n📊 Breakdown per component:");
  calculation.breakdown.forEach((bd) => {
    console.log(`\n  ${bd.materialType.toUpperCase()}:`);
    console.log(`    Available (cut):      ${bd.availableKg.toFixed(2)} kg`);
    console.log(`    Per piece (usable):   ${bd.gramsPerPiece} g`);
    console.log(`    Waste:                ${bd.wastePct}%`);
    console.log(`    Effective per piece:  ${bd.effectiveGramsPerPiece.toFixed(2)} g (with waste)`);
    console.log(`    → Can make:           ${bd.pieces} pieces`);
    if (bd.materialType === calculation.bottleneck) {
      console.log(`    ⚠️  LIMITING FACTOR`);
    }
  });

  divider("8. RECOMPUTE FROM TRANSACTION LOG");
  console.log("\nVerifying totals by recomputing from scratch...");
  const allTransactions = repo.listTransactions(pantone.id);
  const recomputed = recomputePantoneTotals(pantone, allTransactions);

  console.log(`Original kesilen (suprem): ${pantone.materials.suprem?.kesilenKg} kg`);
  console.log(`Recomputed kesilen (suprem): ${recomputed.materials.suprem?.kesilenKg} kg`);
  console.log(`✓ Totals match: ${JSON.stringify(pantone.overallTotals) === JSON.stringify(recomputed.overallTotals)}`);

  divider("DEMO COMPLETE");
  console.log("\n✅ All operations completed successfully!");
  console.log(`📦 Total Pantones: ${repo.listPantones().length}`);
  console.log(`📝 Total Transactions: ${repo.listTransactions().length}`);
  console.log(`🏭 Total Products: ${repo.listProducts().length}`);
  console.log("");
}

// Run demo
main().catch(console.error);
