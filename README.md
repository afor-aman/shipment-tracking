# Shipment Damage Verification

A mobile-friendly web app that guides a claimant through a structured, four-step
photo-capture flow and uses a vision LLM (Anthropic Claude) to verify that
reported shipment damage is genuine and internally consistent before a claim is
accepted.

The goal isn't a perfect fraud detector — it's an honest system that captures
the right evidence, validates each photo, reasons across the set, and pushes
back (retake / human review / reject) when the evidence is weak or contradictory.

## Setup & run

Requirements: Node 18+.

```bash
npm install
cp .env.example .env.local     # then edit .env.local
# set ANTHROPIC_API_KEY=sk-ant-...
npm run dev                    # http://localhost:3000
```

- The API key is read **server-side only** (`ANTHROPIC_API_KEY`); it never
  reaches the browser and is not committed (`.env*` is gitignored).
- Optional `ANTHROPIC_MODEL` overrides the default vision model
  (`claude-sonnet-4-6`).

```bash
npm test        # unit tests for the deterministic logic
npm run build   # type-check + production build
```

## How it works

The flow is a small state machine with four evidence steps, each captured one
at a time:

1. **Shipping label** — parcel + legible label; the tracking number is extracted.
2. **Parcel damage** — visible damage to the box / packaging.
3. **Product** — the unpacked item (must plausibly fit the parcel).
4. **Product damage** — visible damage to the product itself.

Two server endpoints do the LLM work:

- `POST /api/validate-step` — validates a **single** photo against that step's
  required element. Returns `elementPresent`, `clearEnough`, a concrete
  `retakeReason` when unusable, and the tracking number for step 1. If the
  element isn't present or the photo is too poor, the user is asked to retake
  with a specific reason.
- `POST /api/verify` — once all four are accepted, reasons over the photos **as
  a set**: label legibility, product-fits-parcel, damage correspondence, and
  whether the photos look like the same item/session (vs. mismatched or recycled
  images). It returns consistency signals + a confidence.

## Key decisions & tradeoffs

- **Next.js single app (App Router + TS).** UI and API routes in one project so
  LLM calls run server-side and the key stays off the client. Fast to run.
- **Structured output, not prose parsing.** Every LLM call is a *forced
  tool-use* call; the tool input is validated with **zod** (`lib/schemas.ts`)
  before the app acts on it. No regexes over model prose.
- **The model observes; deterministic code decides.** The final verdict is
  **not** emitted by the model. `lib/verdict.ts` maps the model's consistency
  signals to `VERIFIED` / `NEEDS_HUMAN_REVIEW` / `REJECTED` via explicit,
  unit-tested rules. This keeps the decision transparent and lets us **fail
  safe** — contradictory item/parcel → reject; weak/uncertain/low-confidence →
  human review; only all-green-and-confident → verified.
- **Session state is in-memory (client React reducer).** No DB, and images only
  leave the browser for the per-request LLM calls. *Tradeoff:* a reload loses
  progress; a real system would persist to a store keyed by claim id. Chosen to
  keep scope tight and avoid storing claimant photos at rest.
- **Don't trust client input.** Uploads are validated server-side for supported
  image type and a size ceiling (`lib/image.ts`) before hitting the LLM.
- **Graceful degradation.** LLM errors/timeouts at a step are non-fatal (the UI
  offers a retry); at final verification they fail safe to
  `NEEDS_HUMAN_REVIEW` rather than ever auto-verifying.

## Where the tests are

The deterministic layer around the probabilistic model is the place testing
pays off:

- `tests/verdict.test.ts` — the verdict rules (reject/review/verify + priority).
- `tests/schemas.test.ts` — structured-output validation and image parsing.

## Known limitations / with more time

- In-memory session (see tradeoff above) — would add persistence per claim.
- No retry/backoff on rate limits beyond surfacing an error to the user.
- Confidence is surfaced as an *indication*; thresholds aren't yet tunable via
  config.
- Not implemented (explicitly out of scope / stretch): EXIF & duplicate-image
  heuristics, multi-angle reconciliation, an audit-log UI, deployment, accounts,
  and any real claims-backend integration.

## AI assistance

Built with Claude Code. I directed the design (pipeline/state-machine shape,
the "model observes, code decides" split, structured tool-use, fail-safe
degradation) and the assistant generated the implementation against that
structure; I reviewed the output and kept the scope to the required feature set.
