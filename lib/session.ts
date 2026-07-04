import type { StepId } from "./steps";
import type { StepValidation } from "./schemas";

// Client-side, in-memory session model + reducer.
//
// Tradeoff (documented in README): keeping the session in React state means a
// page reload loses progress and images never leave the browser except for the
// per-request LLM calls. That's fine for this exercise — no DB, no PII at rest —
// but a real system would persist to a store keyed by claim id.

export type StepStatus = "pending" | "validating" | "accepted";

export interface StepState {
  status: StepStatus;
  /** data: URL of the captured/uploaded image, for preview + submission. */
  dataUrl: string | null;
  validation: StepValidation | null;
  /** Transient guidance shown to the user (retake reason or error). */
  message: string | null;
  isError: boolean;
}

export interface Session {
  steps: Record<StepId, StepState>;
  currentIndex: number;
}

const emptyStep = (): StepState => ({
  status: "pending",
  dataUrl: null,
  validation: null,
  message: null,
  isError: false,
});

export function initSession(ids: StepId[]): Session {
  const steps = {} as Record<StepId, StepState>;
  for (const id of ids) steps[id] = emptyStep();
  return { steps, currentIndex: 0 };
}

export type Action =
  | { type: "set_image"; id: StepId; dataUrl: string }
  | { type: "validating"; id: StepId }
  | { type: "accepted"; id: StepId; validation: StepValidation }
  | { type: "retake"; id: StepId; message: string }
  | { type: "error"; id: StepId; message: string }
  | { type: "reset"; ids: StepId[] };

export function reducer(state: Session, action: Action): Session {
  switch (action.type) {
    case "reset":
      return initSession(action.ids);
    case "set_image":
      return patch(state, action.id, {
        dataUrl: action.dataUrl,
        message: null,
        isError: false,
      });
    case "validating":
      return patch(state, action.id, {
        status: "validating",
        message: null,
        isError: false,
      });
    case "accepted": {
      const next = patch(state, action.id, {
        status: "accepted",
        validation: action.validation,
        message: null,
        isError: false,
      });
      return { ...next, currentIndex: state.currentIndex + 1 };
    }
    case "retake":
      return patch(state, action.id, {
        status: "pending",
        message: action.message,
        isError: false,
      });
    case "error":
      return patch(state, action.id, {
        status: "pending",
        message: action.message,
        isError: true,
      });
    default:
      return state;
  }
}

function patch(
  state: Session,
  id: StepId,
  changes: Partial<StepState>
): Session {
  return {
    ...state,
    steps: { ...state.steps, [id]: { ...state.steps[id], ...changes } },
  };
}
