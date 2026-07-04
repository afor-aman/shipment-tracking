import type { Consistency } from "./schemas";

// Deterministic verdict derivation.
//
// We do NOT let the model emit the final verdict directly. The model supplies
// observations (consistency signals + confidence + rationale); this pure
// function maps them to a verdict via explicit, testable rules. That keeps the
// decision transparent and lets us fail safe (never auto-VERIFIED on weak or
// contradictory evidence).

export type Verdict = "VERIFIED" | "NEEDS_HUMAN_REVIEW" | "REJECTED";

export interface VerificationSummary {
  verdict: Verdict;
  rationale: string;
  trackingNumber: string | null;
  confidence: number;
  signals: Consistency;
}

// Below this confidence we won't auto-VERIFY even when all signals are green.
const VERIFY_CONFIDENCE_FLOOR = 0.6;

export function deriveVerdict(signals: Consistency): VerificationSummary {
  const reasons: string[] = [];
  let verdict: Verdict;

  // Hard rejections: evidence is internally contradictory or the item doesn't
  // match. These are the fraud signals we can act on directly.
  if (!signals.sameItemAndSession) {
    verdict = "REJECTED";
    reasons.push(
      "Photos do not appear to be from the same item/session (possible mismatched or recycled images)."
    );
  } else if (!signals.productFitsParcel) {
    verdict = "REJECTED";
    reasons.push("The product does not plausibly fit the parcel shown.");
  } else if (!signals.damageConsistent) {
    // Damage that doesn't line up is suspicious but more often ambiguous than
    // outright fraud, so route to a human rather than auto-rejecting.
    verdict = "NEEDS_HUMAN_REVIEW";
    reasons.push(
      "Parcel damage and product damage do not clearly correspond."
    );
  } else if (!signals.labelLegible || !signals.trackingNumber) {
    verdict = "NEEDS_HUMAN_REVIEW";
    reasons.push("The shipping label / tracking number could not be confirmed.");
  } else if (signals.modelConfidence < VERIFY_CONFIDENCE_FLOOR) {
    verdict = "NEEDS_HUMAN_REVIEW";
    reasons.push(
      `Model confidence (${signals.modelConfidence.toFixed(
        2
      )}) is below the auto-verify threshold.`
    );
  } else {
    verdict = "VERIFIED";
    reasons.push("All evidence is present, legible, and internally consistent.");
  }

  return {
    verdict,
    // Lead with our rule-based reason, then include the model's own rationale.
    rationale: `${reasons.join(" ")} ${signals.rationale}`.trim(),
    trackingNumber: signals.trackingNumber,
    confidence: signals.modelConfidence,
    signals,
  };
}
