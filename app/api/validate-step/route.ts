import { NextResponse } from "next/server";
import { getStep, type StepId } from "@/lib/steps";
import { parseDataUrl, ImageError } from "@/lib/image";
import { callVisionTool, LlmError } from "@/lib/anthropic";
import { stepValidationSchema, stepValidationTool } from "@/lib/schemas";

// Per-step validation. Confirms the required element is present and clear, and
// (for the label step) extracts the tracking number.

const SYSTEM = `You are a strict quality checker for a shipment-damage claims flow.
A claimant is capturing evidence one photo at a time on their phone.
Judge ONLY the single photo provided against the required element.
Be conservative: if the required element is not clearly present or the image is
too blurry/dark/cropped to assess, mark it unusable and give a short, concrete
retake instruction (e.g. "Move closer so the tracking code is sharp").
Do not accept unrelated images (screenshots, stock photos, unrelated objects).`;

export async function POST(req: Request) {
  let body: { step?: string; dataUrl?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const stepId = body.step as StepId;
  let step;
  try {
    step = getStep(stepId);
  } catch {
    return NextResponse.json({ error: "Unknown step." }, { status: 400 });
  }

  let image;
  try {
    image = parseDataUrl(body.dataUrl);
  } catch (err) {
    if (err instanceof ImageError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    throw err;
  }

  const userText = `Required element for this step: ${step.requirement}
${
  step.extractsTracking
    ? "Read and return the tracking number if legible; otherwise set trackingNumber to null and explain in retakeReason if it cannot be read."
    : "This step has no tracking number; set trackingNumber to null."
}`;

  try {
    const result = await callVisionTool(
      SYSTEM,
      userText,
      [image],
      stepValidationTool,
      stepValidationSchema
    );

    const accepted = result.elementPresent && result.clearEnough;
    return NextResponse.json({ accepted, validation: result });
  } catch (err) {
    if (err instanceof LlmError) {
      // Non-fatal: let the client offer a retry.
      return NextResponse.json(
        { error: "Couldn't check the photo right now. Please try again." },
        { status: 502 }
      );
    }
    throw err;
  }
}
