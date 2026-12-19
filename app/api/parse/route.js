import { TEMPLATES } from "@/lib/templates";
export const dynamic = "force-dynamic";

// POST /api/parse  { text }  -> { fields }   (AI bonus: plain English -> form)
// 1) If HF_TOKEN is set we ask a free Hugging Face model. 2) Otherwise (or on failure) a local rule-based parser is used.
function heuristic(text) {
  const t = text.toLowerCase();
  const f = {};
  const m = (re) => { const r = t.match(re); return r ? Number(r[1].replace(/,/g, "")) : undefined; };
  const users = m(/(\d[\d,]*)\s*(?:users|students|customers|people|employees|staff)/);
  if (users) f.users = users;
  const storage = m(/(\d[\d,]*)\s*gb\s*(?:of\s*)?(?:storage|data|files|database)/) ?? m(/storage\s*(?:of\s*)?(\d[\d,]*)\s*gb/);
  if (storage !== undefined) f.storageGb = storage;
  const out = m(/(\d[\d,]*)\s*gb\s*(?:of\s*)?(?:data\s*)?(?:out|egress|transfer|download)/) ?? m(/(?:egress|transfer|bandwidth)\s*(?:of\s*)?(\d[\d,]*)\s*gb/);
  if (out !== undefined) f.dataOutGb = out;
  if (/erp|college|campus portal|attendance/.test(t)) f.template = "college-erp";
  else if (/food|delivery|restaurant|canteen/.test(t)) f.template = "food-delivery";
  else if (/result|exam|admission|registration/.test(t)) f.template = "exam-results";
  else if (/steady|flat|constant|api/.test(t)) f.template = "steady-api";
  if (/(os[- ]level|root access|custom os|install (?:my own )?(?:software|drivers)|kernel)/.test(t)) f.needsOsControl = true;
  if (/(stay on campus|on[- ]campus data|data must stay|data residency|inside (?:the )?campus|private data)/.test(t)) f.dataOnCampus = true;
  if (/(shared with|other startups|consortium|community)/.test(t)) f.sharedWithOthers = true;
  if (/(ready[- ]made|off the shelf|no code|no custom)/.test(t)) f.customApp = false;
  return f;
}

async function viaHuggingFace(text) {
  const prompt = `Extract JSON only with keys users(number), storageGb(number), dataOutGb(number), template(one of ${Object.keys(TEMPLATES).join("|")}), needsOsControl(bool), dataOnCampus(bool), sharedWithOthers(bool), customApp(bool). Omit unknown keys. Text: ${text}`;
  const r = await fetch("https://router.huggingface.co/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.HF_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "meta-llama/Llama-3.1-8B-Instruct", messages: [{ role: "user", content: prompt }], max_tokens: 200 }),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error("HF " + r.status);
  const data = await r.json();
  const raw = data.choices?.[0]?.message?.content || "";
  return JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
}

export async function POST(req) {
  let body; try { body = await req.json(); } catch { return Response.json({ errors: ["Body must be valid JSON."] }, { status: 400 }); }
  const text = String(body?.text || "").slice(0, 1000);
  if (text.trim().length < 5) return Response.json({ errors: ["Please describe your workload in a sentence or two."] }, { status: 400 });
  let fields = null, source = "rules";
  if (process.env.HF_TOKEN) { try { fields = await viaHuggingFace(text); source = "huggingface"; } catch { fields = null; } }
  if (!fields) fields = heuristic(text);
  return Response.json({ fields, source });
}
