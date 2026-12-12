import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

let _ai: GoogleGenAI | null = null;
function ai() {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set");
  _ai ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return _ai;
}

export const TEXT_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash";
export const EMBED_MODEL = process.env.GEMINI_EMBED_MODEL || "gemini-embedding-001";

/** Gemini's JSON-schema support is a subset: drop keys it may reject. */
function cleanSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(cleanSchema);
  if (node && typeof node === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === "$schema" || k === "additionalProperties" || k === "~standard") continue;
      out[k] = cleanSchema(v);
    }
    return out;
  }
  return node;
}

/** Ask Gemini for JSON matching a zod schema; validates and retries once. */
export async function generateJSON<T extends z.ZodType>(opts: {
  system: string;
  prompt: string;
  schema: T;
  temperature?: number;
}): Promise<z.infer<T>> {
  const jsonSchema = cleanSchema(z.toJSONSchema(opts.schema));
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await ai().models.generateContent({
        model: TEXT_MODEL,
        contents: opts.prompt,
        config: {
          systemInstruction: opts.system,
          temperature: opts.temperature ?? 0.9,
          responseMimeType: "application/json",
          responseJsonSchema: jsonSchema,
        },
      });
      const text = res.text ?? "";
      return opts.schema.parse(JSON.parse(text));
    } catch (e) {
      lastErr = e;
    }
  }
  throw new Error(`Gemini JSON generation failed: ${String(lastErr)}`);
}

export async function embed(text: string): Promise<number[]> {
  const res = await ai().models.embedContent({
    model: EMBED_MODEL,
    contents: text,
    config: { outputDimensionality: 768 },
  });
  const values = res.embeddings?.[0]?.values;
  if (!values) throw new Error("No embedding returned");
  return values;
}
