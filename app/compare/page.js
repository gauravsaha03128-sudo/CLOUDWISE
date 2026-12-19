import { getScenario, listScenarios } from "@/lib/db";
import { inr } from "@/lib/format";
export const dynamic = "force-dynamic";

const yn = (b) => (b ? "yes" : "no");
export default async function Compare({ searchParams }) {
  let list = [], a = null, b = null, err = null;
  try {
    list = await listScenarios();
    if (searchParams.a && searchParams.b) { [a, b] = await Promise.all([getScenario(searchParams.a), getScenario(searchParams.b)]); }
  } catch (e) { err = e.message; }
  const rows = a && b ? [
    ["Users", (r) => r.input.users], ["Storage (GB)", (r) => r.input.storageGb], ["Data out (GB)", (r) => r.input.dataOutGb],
    ["OS control needed", (r) => yn(r.input.needsOsControl)], ["Data on campus", (r) => yn(r.input.dataOnCampus)],
    ["Service model", (r) => r.result.recommendation.serviceModel], ["Deployment model", (r) => r.result.recommendation.deploymentModel],
    ...a.result.costs.options.map((o, i) => [`${o.label} / month`, (r) => inr(r.result.costs.options[i].total), (r) => r.result.costs.options[i].total]),
    ["Mixed plan / month", (r) => inr(r.result.costs.mixedPlan.total), (r) => r.result.costs.mixedPlan.total],
    ["Over-provisioning waste", (r) => r.result.elasticity.wastePct + "%"], ["Saved by scaling / month", (r) => inr(r.result.elasticity.moneySavedMonthly)],
    ["SLA breach hours", (r) => r.result.elasticity.breachCount, (r) => r.result.elasticity.breachCount],
    ["On-prem break-even", (r) => (r.result.breakEven.crossoverMonth ? "month " + r.result.breakEven.crossoverMonth : "never (60 mo)")],
  ] : [];
  return (
    <>
      <h1>Compare two scenarios</h1>
      {err && <div className="error">Database error: {err}</div>}
      <form className="card row noprint" method="GET">
        <select name="a" defaultValue={searchParams.a || ""} required style={{ maxWidth: 300 }}><option value="">Scenario A…</option>{list.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <select name="b" defaultValue={searchParams.b || ""} required style={{ maxWidth: 300 }}><option value="">Scenario B…</option>{list.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <button type="submit">Compare</button>
      </form>
      {list.length < 2 && !err && <div className="card">Save at least two scenarios on the <a href="/">Advisor</a> page to compare them.</div>}
      {searchParams.a && searchParams.b && (!a || !b) && <div className="error">One of the scenario ids was not found.</div>}
      {a && b && (
        <div className="card" style={{ overflowX: "auto" }}><table>
          <thead><tr><th>Metric</th><th><a style={{ color: "#fff" }} href={`/scenario/${a.id}`}>{a.name}</a></th><th><a style={{ color: "#fff" }} href={`/scenario/${b.id}`}>{b.name}</a></th></tr></thead>
          <tbody>{rows.map(([label, fmt, num]) => {
            const va = num ? num(a) : null, vb = num ? num(b) : null;
            const lowA = num && va < vb, lowB = num && vb < va;
            return <tr key={label}><td>{label}</td><td style={lowA ? { color: "var(--ok)", fontWeight: 700 } : {}}>{fmt(a)}</td><td style={lowB ? { color: "var(--ok)", fontWeight: 700 } : {}}>{fmt(b)}</td></tr>;
          })}</tbody></table>
          <p className="muted">Green = lower (better) value for cost and SLA-breach rows.</p></div>
      )}
    </>
  );
}
