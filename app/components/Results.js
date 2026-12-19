"use client";
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid, LineChart, ReferenceLine } from "recharts";

import { inr } from "@/lib/format";

export default function Results({ data }) {
  const { recommendation: rec, costs, elasticity: el, breakEven: be } = data;
  const chart = el.hours.map((h) => ({ hour: `${String(h.hour).padStart(2, "0")}:00`, Needed: h.needed, "Running (after 1h delay)": h.running, "Fixed for peak": h.fixed, breach: h.breach }));
  return (
    <>
      <div className="card">
        <h2>Recommendation</h2>
        <p><span className="pill">{rec.serviceModel}</span><span className="pill o">{rec.deploymentModel} cloud</span>
          <span className="muted"> rules applied: {rec.rulesApplied.join(", ")} (see <a href="/how-we-decide">How we decide</a>)</span></p>
        <ul>{rec.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
      </div>

      <div className="card">
        <h2>Monthly cost comparison (30-day month)</h2>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead><tr><th>Option</th><th className="n">Compute</th><th className="n">Storage</th><th className="n">Transfer</th><th className="n">Total / month</th></tr></thead>
            <tbody>
              {costs.options.map((o) => (
                <tr key={o.id} className={o.cheapest ? "best" : ""}>
                  <td>{o.label}{o.cheapest && <span className="tag">cheapest</span>}<br /><span className="muted">{o.detail}</span></td>
                  <td className="n">{inr(o.compute)}</td><td className="n">{inr(o.storage)}</td><td className="n">{inr(o.transfer)}</td><td className="n"><b>{inr(o.total)}</b></td>
                </tr>
              ))}
              <tr>
                <td>Mixed plan (bonus)<br /><span className="muted">{costs.mixedPlan.reservedCount} reserved {costs.mixedPlan.vm} + on-demand for peaks</span></td>
                <td className="n">{inr(costs.mixedPlan.compute)}</td><td className="n">{inr(costs.mixedPlan.storage)}</td><td className="n">{inr(costs.mixedPlan.transfer)}</td><td className="n"><b>{inr(costs.mixedPlan.total)}</b></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="muted">Mixed plan: reserved ₹{costs.mixedPlan.reservedCost.toLocaleString("en-IN")} + on-demand ₹{costs.mixedPlan.onDemandCost.toLocaleString("en-IN")} per month. Cheapest mix found automatically by trying every VM size and every reserved count. Saves {inr(costs.mixedPlan.savingVsOnDemand)} vs plain on-demand.</p>
      </div>

      <div className="card">
        <h2>Elasticity simulator ({el.vm})</h2>
        <div className="grid g4" style={{ marginBottom: 14 }}>
          <div className="stat"><b>{el.wastePct}%</b><small>over-provisioning waste with fixed peak fleet</small></div>
          <div className="stat good"><b>{inr(el.moneySavedMonthly)}</b><small>saved per month by scaling</small></div>
          <div className="stat"><b>{el.peakInstances}</b><small>instances at peak (fixed fleet)</small></div>
          <div className={"stat " + (el.breachCount ? "warn" : "good")}><b>{el.breachCount}</b><small>SLA breach hours (scale-up delay)</small></div>
        </div>
        <div style={{ width: "100%", height: 320 }}>
          <ResponsiveContainer>
            <ComposedChart data={chart}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="hour" tick={{ fontSize: 11 }} interval={1} /><YAxis allowDecimals={false} /><Tooltip /><Legend />
              <Bar dataKey="Needed" fill="#3b82f6" />
              <Line type="stepAfter" dataKey="Running (after 1h delay)" stroke="#16a34a" strokeWidth={2} dot={false} />
              <Line type="stepAfter" dataKey="Fixed for peak" stroke="#dc2626" strokeDasharray="6 4" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <p>Fixed provisioning costs {inr(el.fixedMonthlyCost)}/month; elastic scaling costs {inr(el.elasticMonthlyCost)}/month.</p>
        <b>SLA breach hours: </b>
        {el.breachCount === 0 ? <span className="muted">none. Demand never jumps faster than one hour of scaling can follow.</span> :
          el.hours.filter((h) => h.breach).map((h) => (
            <span key={h.hour} className="breach" title={`${h.rps} req/s needs ${h.needed}, only ${h.running} running`}>{String(h.hour).padStart(2, "0")}:00 (needs {h.needed}, has {h.running}{h.overload ? ", overloaded" : ""})</span>
          ))}
      </div>

      <div className="card">
        <h2>Break-even: on-premise vs cheapest cloud (bonus)</h2>
        <p>{be.crossoverMonth
          ? <>On-premise becomes cheaper than cloud in <b>month {be.crossoverMonth}</b> (cloud {inr(be.cloudMonthly)}/month vs on-prem {inr(be.capex)} up-front + {inr(be.onPremMonthlyRunning)}/month).</>
          : <>On-premise <b>never</b> becomes cheaper within {be.series.length - 1} months for this workload (cloud {inr(be.cloudMonthly)}/month).</>}</p>
        <div style={{ width: "100%", height: 280 }}>
          <ResponsiveContainer>
            <LineChart data={be.series}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="month" label={{ value: "month", position: "insideBottom", offset: -2 }} /><YAxis tickFormatter={(v) => (v / 100000).toFixed(1) + "L"} /><Tooltip formatter={(v) => inr(v)} /><Legend />
              <Line dataKey="cloud" name="Cloud (cumulative)" stroke="#2563eb" dot={false} strokeWidth={2} />
              <Line dataKey="onprem" name="On-premise (cumulative)" stroke="#ea580c" dot={false} strokeWidth={2} />
              {be.crossoverMonth && <ReferenceLine x={be.crossoverMonth} stroke="#16a34a" label="break-even" />}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </>
  );
}
