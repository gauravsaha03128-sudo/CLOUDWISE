import { estimate } from "@/lib/engine";
import { saveScenario, listScenarios } from "@/lib/db";
export const dynamic = "force-dynamic";

// GET /api/scenarios  - list saved scenarios
export async function GET() {
  try { return Response.json({ scenarios: await listScenarios() }); }
  catch (e) { return Response.json({ errors: ["Database error: " + e.message] }, { status: 500 }); }
}
// POST /api/scenarios  - validate, compute and save; returns { id, url }
export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return Response.json({ errors: ["Body must be valid JSON."] }, { status: 400 }); }
  const result = estimate(body);
  if (result.errors) return Response.json(result, { status: 400 });
  try {
    const name = (result.input.name || "").trim() || `Scenario ${new Date().toLocaleString("en-IN")}`;
    const id = await saveScenario(name, result.input, result);
    return Response.json({ id, url: `/scenario/${id}` }, { status: 201 });
  } catch (e) { return Response.json({ errors: ["Could not save: " + e.message] }, { status: 500 }); }
}
