// The four required evidence steps, in order. Each step drives both the UI
// (title/instruction shown to the claimant) and the per-step LLM validation
// (what element the model must confirm is present and clear).

export type StepId =
  | "label"
  | "parcel_damage"
  | "product"
  | "product_damage";

export interface StepDef {
  id: StepId;
  title: string;
  /** Shown to the user as the capture instruction. */
  instruction: string;
  /** Describes the required element to the vision model. */
  requirement: string;
  /** Whether this step should extract a tracking number. */
  extractsTracking: boolean;
}

export const STEPS: StepDef[] = [
  {
    id: "label",
    title: "Shipping label",
    instruction:
      "Photograph the parcel so the shipping label is fully visible and the tracking code is legible.",
    requirement:
      "A shipping parcel with a shipping label where the tracking code / number is legible.",
    extractsTracking: true,
  },
  {
    id: "parcel_damage",
    title: "Damage to the parcel",
    instruction:
      "Capture the damaged area of the box or packaging directly (crushed corner, tear, puncture, etc.).",
    requirement:
      "Visible physical damage to the parcel itself (the box or packaging material).",
    extractsTracking: false,
  },
  {
    id: "product",
    title: "The unpacked product",
    instruction:
      "Take the product out of the parcel and photograph the whole item.",
    requirement:
      "The unpacked product shown clearly enough to identify what it is and roughly its size.",
    extractsTracking: false,
  },
  {
    id: "product_damage",
    title: "Damage to the product",
    instruction:
      "Capture the damaged area of the product itself directly.",
    requirement: "Visible physical damage to the product.",
    extractsTracking: false,
  },
];

export function getStep(id: StepId): StepDef {
  const step = STEPS.find((s) => s.id === id);
  if (!step) throw new Error(`Unknown step id: ${id}`);
  return step;
}
