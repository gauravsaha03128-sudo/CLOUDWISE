// Saved scenarios. Production: Postgres (Neon/Supabase) via DATABASE_URL -> stateless app.
// Local dev without DATABASE_URL: falls back to a JSON file in .data/ so you can run instantly.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

let pool = null;
function getPool() {
  if (!pool) {
    const { Pool } = require("pg");
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3, ssl: process.env.DATABASE_URL.includes("localhost") ? false : { rejectUnauthorized: false } });
  }
  return pool;
}
let ready = false;
async function init() {
  if (ready) return;
  await getPool().query(`CREATE TABLE IF NOT EXISTS scenarios (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, input JSONB NOT NULL, result JSONB NOT NULL, created_at TIMESTAMPTZ DEFAULT now())`);
  ready = true;
}

const FILE = path.join(process.cwd(), ".data", "scenarios.json");
const readFile = () => { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return []; } };
const writeFile = (rows) => { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(rows)); };
const useDb = () => !!process.env.DATABASE_URL;
const newId = () => crypto.randomBytes(4).toString("hex");

async function saveScenario(name, input, result) {
  const id = newId();
  if (useDb()) { await init(); await getPool().query("INSERT INTO scenarios (id, name, input, result) VALUES ($1,$2,$3,$4)", [id, name, input, result]); }
  else { const rows = readFile(); rows.unshift({ id, name, input, result, created_at: new Date().toISOString() }); writeFile(rows); }
  return id;
}
async function getScenario(id) {
  if (useDb()) { await init(); const r = await getPool().query("SELECT * FROM scenarios WHERE id=$1", [id]); return r.rows[0] || null; }
  return readFile().find((r) => r.id === id) || null;
}
async function listScenarios() {
  if (useDb()) {
    await init();
    const r = await getPool().query("SELECT id, name, created_at, result->'recommendation'->>'serviceModel' AS service, result->'recommendation'->>'deploymentModel' AS deployment FROM scenarios ORDER BY created_at DESC LIMIT 100");
    return r.rows;
  }
  return readFile().map((r) => ({ id: r.id, name: r.name, created_at: r.created_at, service: r.result.recommendation.serviceModel, deployment: r.result.recommendation.deploymentModel }));
}
async function dbStatus() {
  if (!useDb()) return "file (local dev)";
  try { await init(); await getPool().query("SELECT 1"); return "postgres: connected"; } catch (e) { return "postgres: error"; }
}
module.exports = { saveScenario, getScenario, listScenarios, dbStatus };
