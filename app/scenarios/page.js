import { listScenarios } from "@/lib/db";
export const dynamic = "force-dynamic";

export default async function Scenarios() {
  let rows = [], err = null;
  try { rows = await listScenarios(); } catch (e) { err = e.message; }
  return (
    <>
      <h1>Saved scenarios</h1>
      {err && <div className="error">Database error: {err}</div>}
      {!err && rows.length === 0 && <div className="card">No scenarios yet. <a href="/">Create one</a> and press “Save scenario”.</div>}
      {rows.length > 0 && (
        <div className="card"><table>
          <thead><tr><th>Name</th><th>Recommendation</th><th>Saved</th><th>Link</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}><td><a href={`/scenario/${r.id}`}>{r.name}</a></td><td>{r.service} · {r.deployment}</td>
              <td>{new Date(r.created_at).toLocaleString("en-IN")}</td><td><code>/scenario/{r.id}</code></td></tr>))}</tbody>
        </table>
        <p><a className="btn" href="/compare">Compare two scenarios</a></p></div>
      )}
    </>
  );
}
