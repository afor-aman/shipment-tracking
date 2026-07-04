import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

// Thin wrapper around the Anthropic vision API for forced tool-use calls.
//
// Responsibilities:
//   - hold the client (key from env, server-side only)
//   - enforce a request timeout
//   - force the given tool and return its validated input
// Callers get a typed object or a thrown error; they never see raw model prose.

const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6";
const TIMEOUT_MS = 45_000;

export class LlmError extends Error {}

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new LlmError("ANTHROPIC_API_KEY is not set.");
  }
  if (!client) {
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return client;
}

export interface ImageInput {
  /** Raw base64 (no data: prefix). */
  base64: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
}

interface ToolSpec {
  name: string;
  description: string;
  input_schema: Anthropic.Tool.InputSchema;
}

/**
 * Run a single forced tool-use vision call and return the tool input,
 * validated against `schema`. Throws LlmError on API/timeout/shape failures.
 */
export async function callVisionTool<T>(
  systemPrompt: string,
  userText: string,
  images: ImageInput[],
  tool: ToolSpec,
  schema: z.ZodType<T>
): Promise<T> {
  const anthropic = getClient();

  const content: Anthropic.ContentBlockParam[] = [
    { type: "text", text: userText },
    ...images.map(
      (img): Anthropic.ContentBlockParam => ({
        type: "image",
        source: {
          type: "base64",
          media_type: img.mediaType,
          data: img.base64,
        },
      })
    ),
  ];

  let response: Anthropic.Message;
  try {
    response = await anthropic.messages.create(
      {
        model: MODEL,
        max_tokens: 1024,
        system: systemPrompt,
        tools: [tool],
        tool_choice: { type: "tool", name: tool.name },
        messages: [{ role: "user", content }],
      },
      { timeout: TIMEOUT_MS }
    );
  } catch (err) {
    throw new LlmError(
      `Vision API call failed: ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }

  const toolUse = response.content.find(
    (block): block is Anthropic.ToolUseBlock =>
      block.type === "tool_use" && block.name === tool.name
  );
  if (!toolUse) {
    throw new LlmError("Model did not return the expected tool call.");
  }

  const parsed = schema.safeParse(toolUse.input);
  if (!parsed.success) {
    throw new LlmError(
      `Model output failed validation: ${parsed.error.message}`
    );
  }
  return parsed.data;
}
