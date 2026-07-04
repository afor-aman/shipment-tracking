import { describe, it, expect } from "vitest";
import { deriveVerdict } from "@/lib/verdict";
import type { Consistency } from "@/lib/schemas";

// A fully-consistent, high-confidence baseline; each test tweaks one field.
const good: Consistency = {
  labelLegible: true,
  trackingNumber: "1Z999AA10123456784",
  productFitsParcel: true,
  damageConsistent: true,
  sameItemAndSession: true,
  modelConfidence: 0.9,
  rationale: "Everything lines up.",
};

describe("deriveVerdict", () => {
  it("verifies when all signals are strong", () => {
    expect(deriveVerdict(good).verdict).toBe("VERIFIED");
  });

  it("rejects mismatched / recycled images", () => {
    expect(deriveVerdict({ ...good, sameItemAndSession: false }).verdict).toBe(
      "REJECTED"
    );
  });

  it("rejects when the product does not fit the parcel", () => {
    expect(deriveVerdict({ ...good, productFitsParcel: false }).verdict).toBe(
      "REJECTED"
    );
  });

  it("routes inconsistent damage to human review", () => {
    expect(deriveVerdict({ ...good, damageConsistent: false }).verdict).toBe(
      "NEEDS_HUMAN_REVIEW"
    );
  });

  it("routes a missing tracking number to human review", () => {
    expect(deriveVerdict({ ...good, trackingNumber: null }).verdict).toBe(
      "NEEDS_HUMAN_REVIEW"
    );
    expect(deriveVerdict({ ...good, labelLegible: false }).verdict).toBe(
      "NEEDS_HUMAN_REVIEW"
    );
  });

  it("does not auto-verify below the confidence floor", () => {
    expect(deriveVerdict({ ...good, modelConfidence: 0.4 }).verdict).toBe(
      "NEEDS_HUMAN_REVIEW"
    );
  });

  it("prioritises rejection over other weaknesses", () => {
    // Contradictory item AND low confidence -> still REJECTED (hardest signal).
    const summary = deriveVerdict({
      ...good,
      sameItemAndSession: false,
      modelConfidence: 0.1,
    });
    expect(summary.verdict).toBe("REJECTED");
  });

  it("passes through tracking number and confidence", () => {
    const summary = deriveVerdict(good);
    expect(summary.trackingNumber).toBe("1Z999AA10123456784");
    expect(summary.confidence).toBe(0.9);
  });
});
