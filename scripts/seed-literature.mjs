// Loads public-domain literature from data/literature/*.json into Supabase with embeddings.
// Usage: npm run seed:literature   (reads .env.local)
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { createClient } from "@supabase/supabase-js";

const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY } = process.env;
if (!NEXT_PUBLIC_SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !GEMINI_API_KEY) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and GEMINI_API_KEY in .env.local");
  process.exit(1);
}

const supabase = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
const EMBED_MODEL = process.env.GEMINI_EMBED_MODEL || "gemini-embedding-001";

const dir = path.join(process.cwd(), "data", "literature");
const files = (await readdir(dir)).filter((f) => f.endsWith(".json"));

let total = 0;
for (const file of files) {
  const items = JSON.parse(await readFile(path.join(dir, file), "utf8"));
  for (const item of items) {
    const res = await ai.models.embedContent({
      model: EMBED_MODEL,
      contents: `${item.title}\n${item.text}\n${item.notes ?? ""}\n${(item.themes ?? []).join(", ")}`,
      config: { outputDimensionality: 768 },
    });
    const embedding = res.embeddings?.[0]?.values;
    const { error } = await supabase.from("literature").upsert({ ...item, embedding }, { onConflict: "slug" });
    if (error) console.error(item.slug, error.message);
    else total++;
  }
}
console.log(`Seeded ${total} passages from ${files.length} file(s).`);
