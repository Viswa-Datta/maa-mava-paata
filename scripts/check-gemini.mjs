// Diagnoses Gemini access: lists models your key can use, then tests each
// configured model with (a) a plain prompt and (b) a JSON-schema prompt like the app's.
// Usage: npm run check:gemini
import { GoogleGenAI } from "@google/genai";

const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.error("GEMINI_API_KEY missing in .env.local");
  process.exit(1);
}
const ai = new GoogleGenAI({ apiKey: key });

const chain = [
  process.env.GEMINI_MODEL || "gemini-3.5-flash",
  ...(process.env.GEMINI_FALLBACK_MODELS || "gemini-3.5-flash-lite,gemini-3.7-flash,gemini-3.6-flash").split(","),
]
  .map((m) => m.trim())
  .filter((m, i, a) => m && a.indexOf(m) === i);

console.log("Key ends with:", key.slice(-4));
console.log("\n1) Text models available to this key:");
try {
  const pager = await ai.models.list();
  const names = [];
  for await (const m of pager) {
    if ((m.supportedActions ?? []).includes("generateContent") && /gemini/.test(m.name ?? "")) {
      names.push(m.name.replace("models/", ""));
    }
  }
  console.log("   " + (names.length ? names.join("\n   ") : "(none listed)"));
} catch (e) {
  console.log("   Could not list models:", short(e));
}

const schema = {
  type: "object",
  properties: { telugu: { type: "string" }, roman: { type: "string" } },
  required: ["telugu", "roman"],
};

console.log("\n2) Testing the app's model chain:");
for (const model of chain) {
  const t0 = Date.now();
  const plain = await attempt(() =>
    ai.models.generateContent({ model, contents: "Reply with just: ok" }),
  );
  const json = await attempt(() =>
    ai.models.generateContent({
      model,
      contents: "Give a 3-word Telugu phrase about rain, with romanization.",
      config: { responseMimeType: "application/json", responseJsonSchema: schema },
    }),
  );
  console.log(`   ${model.padEnd(26)} plain: ${plain.padEnd(28)} json: ${json}  (${Date.now() - t0} ms)`);
}

async function attempt(fn) {
  try {
    const r = await fn();
    return "OK " + JSON.stringify((r.text ?? "").slice(0, 40));
  } catch (e) {
    return "FAIL " + short(e);
  }
}

function short(e) {
  const s = String(e?.message ?? e);
  const code = s.match(/"code":\s*(\d{3})/)?.[1] ?? e?.status ?? "";
  const msg = s.match(/"message":\s*"([^"]{0,90})/)?.[1] ?? s.slice(0, 90);
  return `${code} ${msg}`;
}
