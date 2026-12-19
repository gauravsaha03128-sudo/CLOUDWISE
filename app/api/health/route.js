import { dbStatus } from "@/lib/db";
export const dynamic = "force-dynamic";

// GET /health  (rewritten from /api/health in next.config.js)
export async function GET() {
  return Response.json({
    roll_no: process.env.ROLL_NO || "SET_ROLL_NO_ENV_VAR",
    problem: 2,
    commit: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
    status: "ok",
    database: await dbStatus(),
  });
}
