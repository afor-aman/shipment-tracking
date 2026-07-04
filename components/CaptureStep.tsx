"use client";

import { useRef, useState } from "react";
import type { StepDef } from "@/lib/steps";
import type { StepState } from "@/lib/session";

interface Props {
  step: StepDef;
  state: StepState;
  onImage: (dataUrl: string) => void;
  onSubmit: () => void;
}

// One capture step: instruction, camera/file input, preview, submit, and any
// retake/error guidance. `capture="environment"` opens the rear camera on
// phones while still allowing a normal file picker on desktop.
export default function CaptureStep({ step, state, onImage, onSubmit }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);

  function handleFile(file: File | undefined) {
    if (!file) return;
    setReading(true);
    const reader = new FileReader();
    reader.onload = () => {
      setReading(false);
      onImage(reader.result as string);
    };
    reader.onerror = () => setReading(false);
    reader.readAsDataURL(file);
  }

  const busy = state.status === "validating" || reading;

  return (
    <div className="card">
      <h1>{step.title}</h1>
      <p className="muted">{step.instruction}</p>

      <label className="file">
        {state.dataUrl ? "Choose a different photo" : "Tap to take or upload a photo"}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => handleFile(e.target.files?.[0])}
          disabled={busy}
        />
      </label>

      {state.dataUrl && (
        <img className="preview" src={state.dataUrl} alt="Captured evidence" />
      )}

      {state.message && (
        <div className={`alert ${state.isError ? "error" : "retake"}`}>
          {state.message}
        </div>
      )}

      <button onClick={onSubmit} disabled={!state.dataUrl || busy}>
        {state.status === "validating" ? "Checking photo…" : "Use this photo"}
      </button>
    </div>
  );
}
