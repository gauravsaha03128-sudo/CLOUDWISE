import { getScenario } from "@/lib/db";
import Results from "../../components/Results";
import Actions from "../../components/Actions";
export const dynamic = "force-dynamic";

export default async function ScenarioPage({ params }) {
  let row = null, err = null;
  try { row = await getScenario(params.id); } catch (e) { err = e.message; }
  if (err) return <div className="error">Database error: {err}</div>;
  if (!row) return <div className="card"><h1>Scenario not found</h1><p>No saved scenario with id <code>{params.id}</code>. <a href="/scenarios">See saved scenarios</a>.</p></div>;
  const i = row.input;
  return (
    <>
      <h1>{row.name}</h1>
      <p className="muted">Scenario <code>{row.id}</code> · saved {new Date(row.created_at).toLocaleString("en-IN")} · {i.users} users · {i.storageGb} GB storage · {i.dataOutGb} GB out · OS control: {i.needsOsControl ? "yes" : "no"} · data on campus: {i.dataOnCampus ? "yes" : "no"}</p>
      <Actions />
      <Results data={row.result} />
    </>
  );
}
