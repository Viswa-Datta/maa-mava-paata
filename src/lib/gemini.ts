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
  if (isTimeout(e)) return `Gemini is too slow right now. Please try again in a few minutes.`;
  const s = statusOf(e);
  if (s === 503) return "Gemini is overloaded right now (all models busy). Please try again in a minute.";
  if (s === 429) return "Gemini rate limit reached (free-tier quota). Wait a minute or check your quota in AI Studio.";
  if (s === 403) return "Gemini refused the API key (403). Check GEMINI_API_KEY and that its project is active.";
  return `Gemini request failed: ${String(e)}`;
}

type JSONRequest<T extends z.ZodType> = {
  system: string;
  prompt: string;
  schema: T;
  temperature?: number;
  /** Strong models to race before falling back to MODEL_CHAIN. */
  models?: string[];
  /** Use only `models`: fail rather than fall back to a weaker one. */
  only?: boolean;
};

async function askOnce<T extends z.ZodType>(
  model: string,
  opts: JSONRequest<T>,
  jsonSchema: unknown,
  signal: AbortSignal,
): Promise<z.infer<T>> {
  const started = Date.now();
  const res = await ai().models.generateContent({
    model,
    contents: opts.prompt,
    config: {
      systemInstruction: opts.system,
      temperature: opts.temperature ?? 0.9,
      responseMimeType: "application/json",
      responseJsonSchema: jsonSchema,
      abortSignal: signal,
    },
  });
  const parsed = opts.schema.parse(JSON.parse(res.text ?? ""));
  console.log(`[gemini] ${model} answered in ${Math.round((Date.now() - started) / 1000)}s`);
  return parsed;
}

/** Total time the strong models get before the fallback chain takes over. */
const RACE_MS = Number(process.env.GEMINI_RACE_MS || 100_000);
/** Head start for each model over the next, so a quick answer costs only one request. */
const STAGGER_MS = 12_000;

/**
 * Free-tier models are often busy (503) for a few seconds at a time. Rather than wait on
 * one after another, start them slightly apart, let each keep retrying while it is busy,
 * and take the first valid answer.
 */
async function race<T extends z.ZodType>(models: string[], opts: JSONRequest<T>, jsonSchema: unknown): Promise<z.infer<T>> {
  const stop = new AbortController();
  const deadline = Date.now() + RACE_MS;
  const signal = AbortSignal.any([stop.signal, AbortSignal.timeout(RACE_MS)]);
  let busy = 0; // models that failed fast let the next one start at once
  const runner = async (model: string, i: number) => {
    const startAt = Date.now() + i * STAGGER_MS;
    while (Date.now() < startAt && busy < i && !signal.aborted) await sleep(250);
    let badAnswers = 0;
    let counted = false;
    for (let attempt = 0; ; attempt++) {
      if (signal.aborted) throw new DOMException("timed out", "TimeoutError");
      try {
        return await askOnce(model, opts, jsonSchema, signal);
      } catch (e) {
        if (signal.aborted) throw isTimeout(e) ? e : new DOMException("timed out", "TimeoutError");
        const s = statusOf(e);
        console.warn(`[gemini] ${model} ${s ?? "bad answer"}`);
        if (!counted) {
          counted = true;
          busy++;
        }
        const retry = s === 503 || s === 500 || (s === undefined && ++badAnswers < 2);
        const wait = Math.min(3000 + attempt * 2000, 10_000);
        if (!retry || Date.now() + wait > deadline) throw e;
        await sleep(wait);
      }
    }
  };
  try {
    return await Promise.any(models.map(runner));
  } catch (e) {
    const errors = e instanceof AggregateError ? e.errors : [e];
    throw errors.find((x) => [401, 403].includes(statusOf(x) ?? 0)) ?? errors.find((x) => statusOf(x) !== 404) ?? errors[0];
  } finally {
    stop.abort();
  }
}

/** Ask Gemini for JSON matching a zod schema. */
export async function generateJSON<T extends z.ZodType>(opts: JSONRequest<T>): Promise<z.infer<T>> {
  const jsonSchema = cleanSchema(z.toJSONSchema(opts.schema));
  let mainErr: unknown;
  let lastErr: unknown;
  if (opts.models?.length) {
    try {
      return await race(opts.models, opts, jsonSchema);
    } catch (e) {
      mainErr = e;
      if (opts.only || statusOf(e) === 401 || statusOf(e) === 403) throw new Error(friendly(e));
      console.warn("[gemini] strong models unavailable, using a lighter one");
    }
  }
  for (const model of MODEL_CHAIN) {
    if (opts.models?.includes(model)) continue;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await askOnce(model, opts, jsonSchema, AbortSignal.timeout(TIMEOUT_MS));
      } catch (e) {
        lastErr = e;
        const s = statusOf(e);
        console.warn(`[gemini] ${model} ${isTimeout(e) ? "timed out" : (s ?? "bad answer")}`);
        if (s === 401 || s === 403) throw new Error(friendly(e)); // key problem: don't retry
        if (s !== 404 && s !== 400) mainErr ??= e;
        if (isTimeout(e) || s === 404 || s === 400 || s === 429) break; // next model
        if (attempt < 1) await sleep(1500);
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
