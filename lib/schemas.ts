import { z } from "zod";

// ---------------------------------------------------------------------------
// Structured-output contracts.
//
// Every LLM call is a forced tool-use call whose input we validate with zod
// before the app acts on it. The zod schema is the source of truth; we derive
// the Anthropic tool JSON schema from small hand-written objects that mirror
// it (Anthropic wants a JSON Schema, and keeping it explicit is clearer than
// pulling in a zod->json-schema converter for four fields).
// ---------------------------------------------------------------------------

// Per-step validation result.
export const stepValidationSchema = z.object({
  elementPresent: z
    .boolean()
    .describe("Is the required element actually present in the image?"),
  clearEnough: z
    .boolean()
    .describe("Is the image clear/legible enough to assess the element?"),
  retakeReason: z
    .string()
    .nullable()
    .describe(
      "If the photo is unusable, a short concrete instruction for retaking it. Null if the photo is acceptable."
    ),
  trackingNumber: z
    .string()
    .nullable()
    .describe("The tracking number read from the label, or null."),
  notes: z
    .string()
    .describe("One short sentence describing what is visible."),
});

export type StepValidation = z.infer<typeof stepValidationSchema>;

export const stepValidationTool = {
  name: "report_step_validation",
  description:
    "Report whether the captured photo satisfies the required evidence element.",
  input_schema: {
    type: "object" as const,
    properties: {
      elementPresent: { type: "boolean" },
      clearEnough: { type: "boolean" },
      retakeReason: { type: ["string", "null"] },
      trackingNumber: { type: ["string", "null"] },
      notes: { type: "string" },
    },
    required: [
      "elementPresent",
      "clearEnough",
      "retakeReason",
      "trackingNumber",
      "notes",
    ],
  },
};

// Cross-photo consistency signals. These are the model's observations; the
// deterministic verdict layer (verdict.ts) turns them into a verdict.
export const consistencySchema = z.object({
  labelLegible: z.boolean(),
  trackingNumber: z.string().nullable(),
  productFitsParcel: z.boolean(),
  damageConsistent: z
    .boolean()
    .describe(
      "Does the parcel damage plausibly correspond to the product damage?"
    ),
  sameItemAndSession: z
    .boolean()
    .describe(
      "Do the photos look like the same item / capture session rather than mismatched or recycled images?"
    ),
  modelConfidence: z
    .number()
    .min(0)
    .max(1)
    .describe("The model's overall confidence in these signals, 0..1."),
  rationale: z
    .string()
    .describe("Short human-readable explanation of the signals above."),
});

export type Consistency = z.infer<typeof consistencySchema>;

export const consistencyTool = {
  name: "report_consistency",
  description:
    "Report cross-photo consistency signals for the collected evidence set.",
  input_schema: {
    type: "object" as const,
    properties: {
      labelLegible: { type: "boolean" },
      trackingNumber: { type: ["string", "null"] },
      productFitsParcel: { type: "boolean" },
      damageConsistent: { type: "boolean" },
      sameItemAndSession: { type: "boolean" },
      modelConfidence: { type: "number" },
      rationale: { type: "string" },
    },
    required: [
      "labelLegible",
      "trackingNumber",
      "productFitsParcel",
      "damageConsistent",
      "sameItemAndSession",
      "modelConfidence",
      "rationale",
    ],
  },
};
