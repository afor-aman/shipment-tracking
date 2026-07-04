import { NextResponse } from "next/server";
import { STEPS, type StepId } from "@/lib/steps";
import { parseDataUrl, ImageError } from "@/lib/image";
import { callVisionTool, LlmError } from "@/lib/anthropic";
import { consistencySchema, consistencyTool } from "@/lib/schemas";
import { deriveVerdict, type VerificationSummary } from "@/lib/verdict";
import type { ImageInput } from "@/lib/anthropic";

// Final cross-photo consistency analysis. Reasons over all four images as a
// set and returns consistency signals; the deterministic verdict layer turns
// those into the final verdict.

const SYSTEM = `You are verifying a shipment-damage claim by reasoning across a
SET of photos, not each one alone. You will receive four labelled photos:
(1) the parcel with shipping label, (2) damage to the parcel, (3) the unpacked
product, (4) damage to the product.
Assess internal consistency and honestly flag anything weak or contradictory:
- is the label legible and a tracking number readable?
- does the product plausibly fit the parcel (size/type/contents)?
- does the parcel damage plausibly correspond to the product damage?
- do the photos look like the same item and capture session, rather than
  mismatched or recycled/stock images?
Report signals and a calibrated confidence. Do not assume fraud without reason,
but do not paper over inconsistencies.`;

export async function POST(req: Request) {
  let body: { images?: Record<string, string> };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const images = body.images ?? {};
  const parsed: ImageInput[] = [];
  const textBlocks: string[] = [];

  try {
    STEPS.forEach((step, i) => {
      const dataUrl = images[step.id as StepId];
      if (!dataUrl) throw new ImageError(`Missing image for step "${step.id}".`);
      parsed.push(parseDataUrl(dataUrl));
      textBlocks.push(`Photo ${i + 1} — ${step.title}: ${step.requirement}`);
    });
  } catch (err) {
    if (err instanceof ImageError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    throw err;
  }

  try {
    const signals = await callVisionTool(
      SYSTEM,
      textBlocks.join("\n"),
      parsed,
      consistencyTool,
      consistencySchema
    );
    const summary = deriveVerdict(signals);
    return NextResponse.json(summary);
  } catch (err) {
    if (err instanceof LlmError) {
      // Fail safe: never auto-VERIFY on an LLM failure — route to a human.
      const fallback: VerificationSummary = {
        verdict: "NEEDS_HUMAN_REVIEW",
        rationale:
          "Automated verification could not be completed (LLM error/timeout). Routed to human review.",
        trackingNumber: null,
        confidence: 0,
        signals: {
          labelLegible: false,
          trackingNumber: null,
          productFitsParcel: false,
          damageConsistent: false,
          sameItemAndSession: false,
          modelConfidence: 0,
          rationale: "unavailable",
        },
      };
      return NextResponse.json(fallback, { status: 200 });
    }
    throw err;
  }
}
