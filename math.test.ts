/**
 * Comprehensive unit tests for textile stock math.
 * Tests edge cases, validation, delta math correctness, and idempotency.
 */

import { describe, it, expect, beforeEach } from "vitest";
import {
  createPantone,
  enableMaterials,
  recordTransaction,
  updateTransaction,
  softDeleteTransaction,
  recomputePantoneTotals,
  computeDerivedFields,
  createEmptyTotals,
} from "./math.js";
import { computePiecesForProduct, createProduct } from "./products.js";
import { Pantone, Transaction, MaterialTotals } from "./types.js";

describe("Textile Stock Math", () => {
  let pantone: Pantone;

  beforeEach(() => {
    pantone = createPantone("P001", {
      pantoneCode: "19-4052",
      name: "Test Blue",
    });
    pantone = enableMaterials(pantone, ["suprem", "ikiIplik", "ribana"]);
  });

  describe("Derived Fields", () => {
    it("should compute kalan = max(gelen - kesilen, 0)", () => {
      const totals: MaterialTotals = {
        ...createEmptyTotals(),
        gelenKg: 100,
        kesilenKg: 60,
      };

      const result = computeDerivedFields(totals);
      expect(result.kalanKg).toBe(40);
    });

    it("should compute kalan = 0 when kesilen > gelen", () => {
      const totals: MaterialTotals = {
        ...createEmptyTotals(),
        gelenKg: 50,
        kesilenKg: 80,
      };

      const result = computeDerivedFields(totals);
      expect(result.kalanKg).toBe(0);
    });

    it("should compute acik = max(verilen - gelen, 0)", () => {
      const totals: MaterialTotals = {
        ...createEmptyTotals(),
        verilenKg: 100,
        gelenKg: 60,
      };

      const result = computeDerivedFields(totals);
      expect(result.acikKg).toBe(40);
    });

    it("should compute acik = 0 when gelen >= verilen", () => {
      const totals: MaterialTotals = {
        ...createEmptyTotals(),
        verilenKg: 50,
        gelenKg: 50,
      };

      const result = computeDerivedFields(totals);
      expect(result.acikKg).toBe(0);
    });

    it("should compute ihtiyac = max(alinan - kesilen, 0)", () => {
      const totals: MaterialTotals = {
        ...createEmptyTotals(),
        alinanKg: 100,
        kesilenKg: 70,
      };

      const result = computeDerivedFields(totals);
      expect(result.ihtiyacKg).toBe(30);
    });

    it("should compute ihtiyac = 0 when kesilen >= alinan", () => {
      const totals: MaterialTotals = {
        ...createEmptyTotals(),
        alinanKg: 50,
        kesilenKg: 50,
      };

      const result = computeDerivedFields(totals);
      expect(result.ihtiyacKg).toBe(0);
    });
  });

  describe("Transaction Validation", () => {
    it("should reject transaction with kg <= 0", () => {
      const tx: Transaction = {
        id: "TX001",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "ALINAN",
        kg: 0,
        date: new Date(),
      };

      const result = recordTransaction(pantone, tx);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.errors).toHaveLength(1);
        expect(result.errors[0].field).toBe("kg");
      }
    });

    it("should reject transaction with negative kg", () => {
      const tx: Transaction = {
        id: "TX001",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "ALINAN",
        kg: -10,
        date: new Date(),
      };

      const result = recordTransaction(pantone, tx);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.errors[0].field).toBe("kg");
      }
    });

    it("should reject transaction for non-enabled material", () => {
      const disabledPantone = createPantone("P002", { pantoneCode: "123" });

      const tx: Transaction = {
        id: "TX001",
        fabricId: disabledPantone.id,
        materialType: "suprem",
        type: "ALINAN",
        kg: 10,
        date: new Date(),
      };

      const result = recordTransaction(disabledPantone, tx);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.errors[0].field).toBe("materialType");
      }
    });

    it("should warn when KESILEN > GELEN", () => {
      // First add some GELEN
      let tx1: Transaction = {
        id: "TX001",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "GELEN",
        kg: 50,
        date: new Date(),
      };
      let result = recordTransaction(pantone, tx1);
      expect(result.success).toBe(true);
      if (result.success) pantone = result.data;

      // Now cut more than received
      const tx2: Transaction = {
        id: "TX002",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "KESILEN",
        kg: 80,
        date: new Date(),
      };

      result = recordTransaction(pantone, tx2);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.warnings).toBeDefined();
        expect(result.warnings?.[0]).toContain("kesilenKg");
        expect(result.warnings?.[0]).toContain("gelenKg");
      }
    });
  });

  describe("Transaction Recording", () => {
    it("should correctly record ALINAN transaction", () => {
      const tx: Transaction = {
        id: "TX001",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "ALINAN",
        kg: 100,
        date: new Date(),
      };

      const result = recordTransaction(pantone, tx);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.materials.suprem?.alinanKg).toBe(100);
        expect(result.data.materials.suprem?.ihtiyacKg).toBe(100);
      }
    });

    it("should correctly accumulate multiple transactions", () => {
      let current = pantone;

      const tx1: Transaction = {
        id: "TX001",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "ALINAN",
        kg: 100,
        date: new Date(),
      };

      let result = recordTransaction(current, tx1);
      expect(result.success).toBe(true);
      if (result.success) current = result.data;

      const tx2: Transaction = {
        id: "TX002",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "ALINAN",
        kg: 50,
        date: new Date(),
      };

      result = recordTransaction(current, tx2);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.materials.suprem?.alinanKg).toBe(150);
      }
    });

    it("should update overall totals across materials", () => {
      let current = pantone;

      // Add to suprem
      let result = recordTransaction(current, {
        id: "TX001",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "ALINAN",
        kg: 100,
        date: new Date(),
      });
      if (result.success) current = result.data;

      // Add to ikiIplik
      result = recordTransaction(current, {
        id: "TX002",
        fabricId: pantone.id,
        materialType: "ikiIplik",
        type: "ALINAN",
        kg: 50,
        date: new Date(),
      });
      if (result.success) current = result.data;

      expect(current.overallTotals.alinanKg).toBe(150);
    });
  });

  describe("Update and Delete (Idempotent Delta Math)", () => {
    it("should correctly update transaction with delta math", () => {
      // Record initial transaction
      const oldTx: Transaction = {
        id: "TX001",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "ALINAN",
        kg: 100,
        date: new Date(),
      };

      let result = recordTransaction(pantone, oldTx);
      expect(result.success).toBe(true);
      if (!result.success) return;
      pantone = result.data;

      // Update to 150kg
      const newTx: Transaction = {
        ...oldTx,
        kg: 150,
      };

      const updateResult = updateTransaction(pantone, oldTx, newTx);
      expect(updateResult.success).toBe(true);
      if (updateResult.success) {
        // Should be 150, not 250 (idempotent)
        expect(updateResult.data.materials.suprem?.alinanKg).toBe(150);
      }
    });

    it("should handle update changing material type", () => {
      // Record to suprem
      const oldTx: Transaction = {
        id: "TX001",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "ALINAN",
        kg: 100,
        date: new Date(),
      };

      let result = recordTransaction(pantone, oldTx);
      if (!result.success) return;
      pantone = result.data;

      // Move to ikiIplik
      const newTx: Transaction = {
        ...oldTx,
        materialType: "ikiIplik",
      };

      const updateResult = updateTransaction(pantone, oldTx, newTx);
      expect(updateResult.success).toBe(true);
      if (updateResult.success) {
        expect(updateResult.data.materials.suprem?.alinanKg).toBe(0);
        expect(updateResult.data.materials.ikiIplik?.alinanKg).toBe(100);
      }
    });

    it("should correctly soft delete transaction", () => {
      const tx: Transaction = {
        id: "TX001",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "ALINAN",
        kg: 100,
        date: new Date(),
      };

      let result = recordTransaction(pantone, tx);
      if (!result.success) return;
      pantone = result.data;

      expect(pantone.materials.suprem?.alinanKg).toBe(100);

      // Delete
      pantone = softDeleteTransaction(pantone, tx);
      expect(pantone.materials.suprem?.alinanKg).toBe(0);
    });

    it("should be idempotent when updating to the same value", () => {
      const tx: Transaction = {
        id: "TX001",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "ALINAN",
        kg: 100,
        date: new Date(),
      };

      let result = recordTransaction(pantone, tx);
      if (!result.success) return;
      let state1 = result.data;

      // Update from 100 to 150
      const newTx: Transaction = { ...tx, kg: 150 };
      let updateResult = updateTransaction(state1, tx, newTx);
      if (!updateResult.success) return;
      state1 = updateResult.data;

      expect(state1.materials.suprem?.alinanKg).toBe(150);

      // Update from 150 to 150 (no change - idempotent)
      updateResult = updateTransaction(state1, newTx, newTx);
      if (!updateResult.success) return;
      const state2 = updateResult.data;

      expect(state2.materials.suprem?.alinanKg).toBe(150);
    });
  });

  describe("Recompute from Transaction Log", () => {
    it("should correctly recompute totals from transaction list", () => {
      const transactions: Transaction[] = [
        {
          id: "TX001",
          fabricId: pantone.id,
          materialType: "suprem",
          type: "ALINAN",
          kg: 100,
          date: new Date(),
        },
        {
          id: "TX002",
          fabricId: pantone.id,
          materialType: "suprem",
          type: "GELEN",
          kg: 80,
          date: new Date(),
        },
        {
          id: "TX003",
          fabricId: pantone.id,
          materialType: "suprem",
          type: "KESILEN",
          kg: 50,
          date: new Date(),
        },
      ];

      const recomputed = recomputePantoneTotals(pantone, transactions);

      expect(recomputed.materials.suprem?.alinanKg).toBe(100);
      expect(recomputed.materials.suprem?.gelenKg).toBe(80);
      expect(recomputed.materials.suprem?.kesilenKg).toBe(50);
      expect(recomputed.materials.suprem?.kalanKg).toBe(30); // 80 - 50
      expect(recomputed.materials.suprem?.ihtiyacKg).toBe(50); // 100 - 50
    });

    it("should ignore deleted transactions", () => {
      const transactions: Transaction[] = [
        {
          id: "TX001",
          fabricId: pantone.id,
          materialType: "suprem",
          type: "ALINAN",
          kg: 100,
          date: new Date(),
        },
        {
          id: "TX002",
          fabricId: pantone.id,
          materialType: "suprem",
          type: "ALINAN",
          kg: 50,
          date: new Date(),
          isDeleted: true,
        },
      ];

      const recomputed = recomputePantoneTotals(pantone, transactions);
      expect(recomputed.materials.suprem?.alinanKg).toBe(100);
    });
  });

  describe("Crossing Scenarios", () => {
    it("should handle GELEN < VERILEN → acik > 0", () => {
      let current = pantone;

      // Allocate 100kg
      let result = recordTransaction(current, {
        id: "TX001",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "VERILEN",
        kg: 100,
        date: new Date(),
      });
      if (!result.success) return;
      current = result.data;

      // Receive only 60kg
      result = recordTransaction(current, {
        id: "TX002",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "GELEN",
        kg: 60,
        date: new Date(),
      });
      if (!result.success) return;
      current = result.data;

      const totals = current.materials.suprem!;
      expect(totals.verilenKg).toBe(100);
      expect(totals.gelenKg).toBe(60);
      expect(totals.acikKg).toBe(40); // 100 - 60
    });

    it("should handle KESILEN > GELEN → kalan = 0", () => {
      let current = pantone;

      // Receive 50kg
      let result = recordTransaction(current, {
        id: "TX001",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "GELEN",
        kg: 50,
        date: new Date(),
      });
      if (!result.success) return;
      current = result.data;

      // Cut 80kg
      result = recordTransaction(current, {
        id: "TX002",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "KESILEN",
        kg: 80,
        date: new Date(),
      });
      if (!result.success) return;
      current = result.data;

      const totals = current.materials.suprem!;
      expect(totals.gelenKg).toBe(50);
      expect(totals.kesilenKg).toBe(80);
      expect(totals.kalanKg).toBe(0); // max(50 - 80, 0) = 0
    });

    it("should compute overall totals as sum of derived fields, not derived from sums", () => {
      let current = pantone;

      // Suprem: gelen=75, kesilen=50 → kalan=25, acik=5
      let result = recordTransaction(current, {
        id: "TX001",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "VERILEN",
        kg: 80,
        date: new Date(),
      });
      if (!result.success) return;
      current = result.data;

      result = recordTransaction(current, {
        id: "TX002",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "GELEN",
        kg: 75,
        date: new Date(),
      });
      if (!result.success) return;
      current = result.data;

      result = recordTransaction(current, {
        id: "TX003",
        fabricId: pantone.id,
        materialType: "suprem",
        type: "KESILEN",
        kg: 50,
        date: new Date(),
      });
      if (!result.success) return;
      current = result.data;

      // IkiIplik: gelen=130, kesilen=100 → kalan=30, acik=0
      result = recordTransaction(current, {
        id: "TX004",
        fabricId: pantone.id,
        materialType: "ikiIplik",
        type: "GELEN",
        kg: 130,
        date: new Date(),
      });
      if (!result.success) return;
      current = result.data;

      result = recordTransaction(current, {
        id: "TX005",
        fabricId: pantone.id,
        materialType: "ikiIplik",
        type: "KESILEN",
        kg: 100,
        date: new Date(),
      });
      if (!result.success) return;
      current = result.data;

      // Ribana: gelen=45, kesilen=50 → kalan=0, acik=15
      result = recordTransaction(current, {
        id: "TX006",
        fabricId: pantone.id,
        materialType: "ribana",
        type: "VERILEN",
        kg: 60,
        date: new Date(),
      });
      if (!result.success) return;
      current = result.data;

      result = recordTransaction(current, {
        id: "TX007",
        fabricId: pantone.id,
        materialType: "ribana",
        type: "GELEN",
        kg: 45,
        date: new Date(),
      });
      if (!result.success) return;
      current = result.data;

      result = recordTransaction(current, {
        id: "TX008",
        fabricId: pantone.id,
        materialType: "ribana",
        type: "KESILEN",
        kg: 50,
        date: new Date(),
      });
      if (!result.success) return;
      current = result.data;

      // Verify per-material derived fields
      expect(current.materials.suprem?.kalanKg).toBe(25); // max(75-50, 0)
      expect(current.materials.suprem?.acikKg).toBe(5);   // max(80-75, 0)
      expect(current.materials.ikiIplik?.kalanKg).toBe(30); // max(130-100, 0)
      expect(current.materials.ikiIplik?.acikKg).toBe(0);   // max(0-130, 0)
      expect(current.materials.ribana?.kalanKg).toBe(0);    // max(45-50, 0)
      expect(current.materials.ribana?.acikKg).toBe(15);    // max(60-45, 0)

      // Overall totals MUST be sum of derived fields, not derived from sums
      const overall = current.overallTotals;
      expect(overall.gelenKg).toBe(250);   // 75 + 130 + 45
      expect(overall.kesilenKg).toBe(200); // 50 + 100 + 50
      expect(overall.kalanKg).toBe(55);    // 25 + 30 + 0 (NOT max(250-200, 0) = 50)
      expect(overall.verilenKg).toBe(140); // 80 + 0 + 60
      expect(overall.acikKg).toBe(20);     // 5 + 0 + 15 (NOT max(140-250, 0) = 0)
    });
  });
});

describe("Product BOM Calculations", () => {
  let pantone: Pantone;

  beforeEach(() => {
    pantone = createPantone("P001", { pantoneCode: "123" });
    pantone = enableMaterials(pantone, ["suprem", "ikiIplik", "ribana"]);

    // Set up some cut stock
    let result = recordTransaction(pantone, {
      id: "TX001",
      fabricId: pantone.id,
      materialType: "suprem",
      type: "KESILEN",
      kg: 10,
      date: new Date(),
    });
    if (result.success) pantone = result.data;

    result = recordTransaction(pantone, {
      id: "TX002",
      fabricId: pantone.id,
      materialType: "ikiIplik",
      type: "KESILEN",
      kg: 8,
      date: new Date(),
    });
    if (result.success) pantone = result.data;

    result = recordTransaction(pantone, {
      id: "TX003",
      fabricId: pantone.id,
      materialType: "ribana",
      type: "KESILEN",
      kg: 5,
      date: new Date(),
    });
    if (result.success) pantone = result.data;
  });

  describe("Product Validation", () => {
    it("should reject component with gramsPerPiece <= 0", () => {
      const result = createProduct("P001", "Test", [
        {
          materialType: "suprem",
          gramsPerPiece: 0,
          wastePct: 10,
        },
      ]);

      expect(result.success).toBe(false);
    });

    it("should reject component with negative wastePct", () => {
      const result = createProduct("P001", "Test", [
        {
          materialType: "suprem",
          gramsPerPiece: 100,
          wastePct: -5,
        },
      ]);

      expect(result.success).toBe(false);
    });

    it("should reject component with wastePct >= 50", () => {
      const result = createProduct("P001", "Test", [
        {
          materialType: "suprem",
          gramsPerPiece: 100,
          wastePct: 50,
        },
      ]);

      expect(result.success).toBe(false);
    });
  });

  describe("Multi-Component Product Min Rule", () => {
    it("should return minimum pieces across all components", () => {
      // suprem: 10kg = 10,000g with 10% waste → 9,000g usable / 200g = 45 pieces
      // ikiIplik: 8kg = 8,000g with 5% waste → 7,600g usable / 150g = 50 pieces
      // ribana: 5kg = 5,000g with 8% waste → 4,600g usable / 50g = 92 pieces
      // Min = 45 (suprem is bottleneck)

      const productResult = createProduct("P001", "Test Product", [
        {
          materialType: "suprem",
          gramsPerPiece: 200,
          wastePct: 10,
        },
        {
          materialType: "ikiIplik",
          gramsPerPiece: 150,
          wastePct: 5,
        },
        {
          materialType: "ribana",
          gramsPerPiece: 50,
          wastePct: 8,
        },
      ]);

      if (!productResult.success) return;
      const product = productResult.data;

      const result = computePiecesForProduct(pantone, product);
      expect(result.success).toBe(true);

      if (result.success) {
        expect(result.data.pieces).toBe(45);
        expect(result.data.bottleneck).toBe("suprem");

        // Verify breakdown
        const supremBreakdown = result.data.breakdown.find(
          (b) => b.materialType === "suprem"
        );
        expect(supremBreakdown?.pieces).toBe(45);

        const ikiIplikBreakdown = result.data.breakdown.find(
          (b) => b.materialType === "ikiIplik"
        );
        expect(ikiIplikBreakdown?.pieces).toBe(50);

        const ribanaBreakdown = result.data.breakdown.find(
          (b) => b.materialType === "ribana"
        );
        expect(ribanaBreakdown?.pieces).toBe(92);
      }
    });

    it("should handle zero waste correctly", () => {
      // 10kg = 10,000g, 0% waste → 10,000g / 250g = 40 pieces
      const productResult = createProduct("P001", "Test", [
        {
          materialType: "suprem",
          gramsPerPiece: 250,
          wastePct: 0,
        },
      ]);

      if (!productResult.success) return;
      const product = productResult.data;

      const result = computePiecesForProduct(pantone, product);
      if (result.success) {
        expect(result.data.pieces).toBe(40);
      }
    });

    it("should floor fractional pieces", () => {
      // 10kg = 10,000g, 10% waste → 9,000g / 199g = 45.226... → floor to 45
      const productResult = createProduct("P001", "Test", [
        {
          materialType: "suprem",
          gramsPerPiece: 199,
          wastePct: 10,
        },
      ]);

      if (!productResult.success) return;
      const product = productResult.data;

      const result = computePiecesForProduct(pantone, product);
      if (result.success) {
        expect(result.data.pieces).toBe(45);
      }
    });

    it("should reject product with non-enabled material", () => {
      const disabledPantone = createPantone("P002", { pantoneCode: "456" });

      const productResult = createProduct("P001", "Test", [
        {
          materialType: "suprem",
          gramsPerPiece: 100,
          wastePct: 10,
        },
      ]);

      if (!productResult.success) return;
      const product = productResult.data;

      const result = computePiecesForProduct(disabledPantone, product);
      expect(result.success).toBe(false);
    });
  });
});
