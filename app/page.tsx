"use client";

import { useReducer, useState } from "react";
import { STEPS } from "@/lib/steps";
import {
  reducer,
  initSession,
  type Session,
} from "@/lib/session";
import CaptureStep from "@/components/CaptureStep";
import Summary from "@/components/Summary";
import type { VerificationSummary } from "@/lib/verdict";

const STEP_IDS = STEPS.map((s) => s.id);

export default function Page() {
  const [session, dispatch] = useReducer(
    reducer,
    STEP_IDS,
    initSession as (ids: typeof STEP_IDS) => Session
  );
  const [summary, setSummary] = useState<VerificationSummary | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const allDone = session.currentIndex >= STEPS.length;

  async function submitStep(index: number) {
    const step = STEPS[index];
    const st = session.steps[step.id];
    if (!st.dataUrl) return;

    dispatch({ type: "validating", id: step.id });
    try {
      const res = await fetch("/api/validate-step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: step.id, dataUrl: st.dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        dispatch({ type: "error", id: step.id, message: data.error ?? "Request failed." });
        return;
      }
      if (data.accepted) {
        dispatch({ type: "accepted", id: step.id, validation: data.validation });
      } else {
        dispatch({
          type: "retake",
          id: step.id,
          message:
            data.validation?.retakeReason ??
            "This photo can't be used. Please retake it.",
        });
      }
    } catch {
      dispatch({
        type: "error",
        id: step.id,
        message: "Network error. Please try again.",
      });
    }
  }

  async function runVerification() {
    setVerifying(true);
    setVerifyError(null);
    try {
      const images: Record<string, string> = {};
      for (const step of STEPS) images[step.id] = session.steps[step.id].dataUrl!;
      const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ images }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVerifyError(data.error ?? "Verification failed.");
        return;
      }
      setSummary(data);
    } catch {
      setVerifyError("Network error while verifying. Please try again.");
    } finally {
      setVerifying(false);
    }
  }

  function restart() {
    setSummary(null);
    setVerifyError(null);
    dispatch({ type: "reset", ids: STEP_IDS });
  }

  return (
    <main>
      <h1>Shipment Damage Verification</h1>
      <p className="muted">
        Capture four photos of your damaged shipment. We check each one and then
        review them together.
      </p>

      <div className="progress" aria-hidden>
        {STEPS.map((s, i) => (
          <div
            key={s.id}
            className={`dot ${
              session.steps[s.id].status === "accepted"
                ? "done"
                : i === session.currentIndex && !summary
                ? "active"
                : ""
            }`}
          />
        ))}
      </div>

      {summary ? (
        <Summary summary={summary} onRestart={restart} />
      ) : !allDone ? (
        <CaptureStep
          step={STEPS[session.currentIndex]}
          state={session.steps[STEPS[session.currentIndex].id]}
          onImage={(dataUrl) =>
            dispatch({
              type: "set_image",
              id: STEPS[session.currentIndex].id,
              dataUrl,
            })
          }
          onSubmit={() => submitStep(session.currentIndex)}
        />
      ) : (
        <div className="card">
          <h1>All photos captured</h1>
          <p className="muted">
            Run the cross-photo consistency check to get a verdict.
          </p>
          {verifyError && <div className="alert error">{verifyError}</div>}
          <button onClick={runVerification} disabled={verifying}>
            {verifying ? "Verifying…" : "Verify claim"}
          </button>
        </div>
      )}
    </main>
  );
}
