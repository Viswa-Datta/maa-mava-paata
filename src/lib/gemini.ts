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

/**
 * Models tried in order. When one is overloaded (503), rate-limited (429) or
 * unavailable (404), the next one is used. Override with GEMINI_FALLBACK_MODELS
 * (comma-separated).
 */
const MODEL_CHAIN = [
  TEXT_MODEL,
  ...(process.env.GEMINI_FALLBACK_MODELS || "gemini-3.5-flash-lite,gemini-3.7-flash,gemini-3.6-flash")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean),
].filter((m, i, all) => all.indexOf(m) === i);

/**
 * Stronger models for the actual songwriting, tried before MODEL_CHAIN. All have a free
 * tier. Override with GEMINI_WRITER_MODELS (comma-separated).
 */
export const WRITER_MODELS = (process.env.GEMINI_WRITER_MODELS || "gemini-4-hydrogen,gemini-helium,gemini-3.8-flash")
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Max time for one Gemini request before giving up on it (default 75s). */
const TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS || 75_000);

function isTimeout(e: unknown): boolean {
  const name = (e as { name?: string })?.name;
  return name === "TimeoutError" || name === "AbortError" || /aborted|timed? ?out/i.test(String(e));
}

function statusOf(e: unknown): number | undefined {
  const s = (e as { status?: unknown })?.status;
  if (typeof s === "number") return s;
  const m = String(e).match(/"code":\s*(\d{3})/);
  return m ? Number(m[1]) : undefined;
}

function friendly(e: unknown): string {
  if (isTimeout(e)) return `Gemini didn't answer within ${Math.round(TIMEOUT_MS / 1000)}s (all models). Please try again.`;
  const s = statusOf(e);
  if (s === 503) return "Gemini is overloaded right now (all models busy). Please try again in a minute.";
  if (s === 429) return "Gemini rate limit reached (free-tier quota). Wait a minute or check your quota in AI Studio.";
  if (s === 403) return "Gemini refused the API key (403). Check GEMINI_API_KEY and that its project is active.";
  return `Gemini request failed: ${String(e)}`;
}

/** Ask Gemini for JSON matching a zod schema. Retries busy models, then falls back. */
export async function generateJSON<T extends z.ZodType>(opts: {
  system: string;
  prompt: string;
  schema: T;
  temperature?: number;
  /** Models to try first; MODEL_CHAIN stays as the safety net. */
  models?: string[];
  /** Use only `models`: fail rather than fall back to a weaker one. */
  only?: boolean;
}): Promise<z.infer<T>> {
  const jsonSchema = cleanSchema(z.toJSONSchema(opts.schema));
  let lastErr: unknown;
  // The most useful error to show: a busy/limit error beats "model not found" from a backup.
  let mainErr: unknown;
  const chain = [...(opts.models ?? []), ...(opts.only ? [] : MODEL_CHAIN)].filter((m, i, all) => all.indexOf(m) === i);
  for (const model of chain) {
    // Per model: up to 2 tries, for a busy model or bad JSON.
    for (let attempt = 0; attempt < 2; attempt++) {
      const started = Date.now();
      try {
        const res = await ai().models.generateContent({
          model,
          contents: opts.prompt,
          config: {
            systemInstruction: opts.system,
            temperature: opts.temperature ?? 0.9,
            responseMimeType: "application/json",
            responseJsonSchema: jsonSchema,
            abortSignal: AbortSignal.timeout(TIMEOUT_MS),
          },
        });
        console.log(`[gemini] ${model} answered in ${Math.round((Date.now() - started) / 1000)}s`);
        return opts.schema.parse(JSON.parse(res.text ?? ""));
      } catch (e) {
        lastErr = e;
        if (isTimeout(e)) {
          console.warn(`[gemini] ${model} timed out after ${Math.round(TIMEOUT_MS / 1000)}s, trying next model`);
          mainErr ??= e;
          break; // a hung model rarely recovers on retry → next model
        }
        const s = statusOf(e);
        console.warn(`[gemini] ${model} error ${s ?? ""}`);
        if (s !== 404 && s !== 400 && mainErr === undefined) mainErr = e;
        if (s === 404 || s === 400) {
          console.warn(`[gemini] model ${model} unavailable, trying next`);
          break; // model missing/unsupported → next model
        }
        if (s === 401 || s === 403) throw new Error(friendly(e)); // key problem: don't retry
        if (s === 503 || s === 429 || s === 500) {
          // Busy: one quick retry, then move on. Waiting longer on one model just stalls the song.
          if (attempt >= 1) break;
          await sleep(1500 * (attempt + 1) + Math.random() * 500);
          continue;
        }
        if (attempt >= 1) break; // invalid JSON twice → try next model
      }
    }
  }
  throw new Error(friendly(mainErr ?? lastErr));
}

/**
 * Plain-text generation with Google Search grounding, so answers reflect what is
 * happening now. Returns the text plus the web sources Gemini used.
 */
export async function generateGrounded(prompt: string): Promise<{ text: string; sources: { title: string; url: string }[] }> {
  let lastErr: unknown;
  let mainErr: unknown;
  for (const model of MODEL_CHAIN) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await ai().models.generateContent({
          model,
          contents: prompt,
          config: { tools: [{ googleSearch: {} }], temperature: 0.7, abortSignal: AbortSignal.timeout(45_000) },
        });
        const chunks = res.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        const sources = chunks
          .map((c) => ({ title: c.web?.title ?? "", url: c.web?.uri ?? "" }))
          .filter((s) => s.url);
        return { text: res.text ?? "", sources };
      } catch (e) {
        lastErr = e;
        if (isTimeout(e)) {
          mainErr ??= e;
          break;
        }
        const s = statusOf(e);
        if (s !== 404 && s !== 400 && mainErr === undefined) mainErr = e;
        if (s === 404 || s === 400) break;
        if (s === 401 || s === 403) throw new Error(friendly(e));
        if (s === 503 || s === 429 || s === 500) {
          if (attempt < 1) await sleep(2000);
          continue;
        }
        break;
      }
    }
  }
  throw new Error(friendly(mainErr ?? lastErr));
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
