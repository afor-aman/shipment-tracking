import type { ImageInput } from "./anthropic";

// Server-side validation of a client-supplied image data URL. We do not trust
// client input: enforce a supported image type and a size ceiling before the
// bytes ever reach the LLM.

const SUPPORTED: Record<string, ImageInput["mediaType"]> = {
  "image/jpeg": "image/jpeg",
  "image/png": "image/png",
  "image/webp": "image/webp",
  "image/gif": "image/gif",
};

// ~8 MB of decoded image; base64 is ~4/3 larger.
const MAX_BYTES = 8 * 1024 * 1024;

export class ImageError extends Error {}

export function parseDataUrl(dataUrl: unknown): ImageInput {
  if (typeof dataUrl !== "string") {
    throw new ImageError("Image is missing or not a string.");
  }
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!match) {
    throw new ImageError("Expected a base64 image data URL.");
  }
  const [, mime, base64] = match;
  const mediaType = SUPPORTED[mime];
  if (!mediaType) {
    throw new ImageError(`Unsupported image type: ${mime}.`);
  }
  const bytes = Math.floor((base64.length * 3) / 4);
  if (bytes > MAX_BYTES) {
    throw new ImageError("Image is too large (max ~8 MB).");
  }
  return { base64, mediaType };
}
