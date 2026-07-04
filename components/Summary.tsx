"use client";

import type { VerificationSummary } from "@/lib/verdict";

const VERDICT_LABEL: Record<VerificationSummary["verdict"], string> = {
  VERIFIED: "Verified",
  NEEDS_HUMAN_REVIEW: "Needs human review",
  REJECTED: "Rejected",
};

export default function Summary({
  summary,
  onRestart,
}: {
  summary: VerificationSummary;
  onRestart: () => void;
}) {
  const s = summary.signals;
  return (
    <div className="card">
      <p className={`verdict ${summary.verdict}`}>
        {VERDICT_LABEL[summary.verdict]}
      </p>
      <p className="muted">
        Confidence: {(summary.confidence * 100).toFixed(0)}%
      </p>

      <dl>
        <dt>Rationale</dt>
        <dd>{summary.rationale}</dd>

        <dt>Tracking number</dt>
        <dd>{summary.trackingNumber ?? "—"}</dd>

        <dt>Signals</dt>
        <dd>
          Label legible: {yn(s.labelLegible)} · Product fits parcel:{" "}
          {yn(s.productFitsParcel)} · Damage consistent:{" "}
          {yn(s.damageConsistent)} · Same item/session:{" "}
          {yn(s.sameItemAndSession)}
        </dd>
      </dl>

      <button className="secondary" onClick={onRestart}>
        Start a new claim
      </button>
    </div>
  );
}

const yn = (v: boolean) => (v ? "yes" : "no");
