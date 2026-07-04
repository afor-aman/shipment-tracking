import { describe, it, expect } from "vitest";
import { stepValidationSchema, consistencySchema } from "@/lib/schemas";
import { parseDataUrl, ImageError } from "@/lib/image";

describe("stepValidationSchema", () => {
  it("accepts a well-formed model output", () => {
    const r = stepValidationSchema.safeParse({
      elementPresent: true,
      clearEnough: true,
      retakeReason: null,
      trackingNumber: "1Z999",
      notes: "Label visible.",
    });
    expect(r.success).toBe(true);
  });

  it("rejects output missing required fields", () => {
    const r = stepValidationSchema.safeParse({ elementPresent: true });
    expect(r.success).toBe(false);
  });

  it("rejects wrong types", () => {
    const r = stepValidationSchema.safeParse({
      elementPresent: "yes",
      clearEnough: true,
      retakeReason: null,
      trackingNumber: null,
      notes: "x",
    });
    expect(r.success).toBe(false);
  });
});

describe("consistencySchema", () => {
  it("bounds confidence to 0..1", () => {
    const base = {
      labelLegible: true,
      trackingNumber: null,
      productFitsParcel: true,
      damageConsistent: true,
      sameItemAndSession: true,
      rationale: "ok",
    };
    expect(consistencySchema.safeParse({ ...base, modelConfidence: 0.5 }).success).toBe(
      true
    );
    expect(consistencySchema.safeParse({ ...base, modelConfidence: 1.5 }).success).toBe(
      false
    );
  });
});

describe("parseDataUrl", () => {
  it("parses a valid jpeg data URL", () => {
    const img = parseDataUrl("data:image/jpeg;base64,AAAA");
    expect(img.mediaType).toBe("image/jpeg");
    expect(img.base64).toBe("AAAA");
  });

  it("rejects non-image / non-data-url input", () => {
    expect(() => parseDataUrl("https://example.com/a.jpg")).toThrow(ImageError);
    expect(() => parseDataUrl("data:text/plain;base64,AAAA")).toThrow(ImageError);
    expect(() => parseDataUrl(42)).toThrow(ImageError);
  });
});
