import { estimate } from "@/lib/engine";
export const dynamic = "force-dynamic";

// POST /api/estimate  - body: workload JSON, returns the full cost breakdown
export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return Response.json({ errors: ["Body must be valid JSON."] }, { status: 400 }); }
  const result = estimate(body);
  if (result.errors) return Response.json(result, { status: 400 });
  return Response.json(result);
}
