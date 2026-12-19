import { getScenario } from "@/lib/db";
export const dynamic = "force-dynamic";

// GET /api/scenarios/{id}
export async function GET(_req, { params }) {
  try {
    const row = await getScenario(params.id);
    if (!row) return Response.json({ errors: ["Scenario not found."] }, { status: 404 });
    return Response.json(row);
  } catch (e) { return Response.json({ errors: ["Database error: " + e.message] }, { status: 500 }); }
}
