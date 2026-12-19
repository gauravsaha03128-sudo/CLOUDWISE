import { RULES } from "@/lib/engine";
import { SYSTEM, RATE_CARD, ASSUMPTIONS } from "@/config/params";

export const metadata = { title: "How we decide - CloudWise" };
export default function How() {
  return (
    <>
      <h1>How we decide</h1>
      <div className="card"><h2>Recommendation rules (checked in this order)</h2>
        <table><thead><tr><th>#</th><th>Type</th><th>Rule</th></tr></thead>
          <tbody>{RULES.map((r) => <tr key={r.id}><td>{r.id}</td><td>{r.kind}</td><td>{r.text}</td></tr>)}</tbody></table>
        <p className="muted">Community and Public deployment apply only when data is free to leave campus. A reason sentence built from your inputs is shown with every recommendation.</p>
      </div>
      <div className="card"><h2>System parameters (config/params.js)</h2>
        <ul>
          <li>Target utilisation: <b>{SYSTEM.targetUtilisation * 100}%</b> per instance</li>
          <li>Minimum instances: <b>{SYSTEM.minInstances}</b> at every hour</li>
          <li>Scale-up delay: <b>{SYSTEM.scaleUpDelayHours} hour</b>. A new instance serves traffic only from the next hour. Scaling down is instant.</li>
          <li>Instances needed in an hour = ceiling(requests per second ÷ (capacity × {SYSTEM.targetUtilisation})), never below {SYSTEM.minInstances}</li>
        </ul>
      </div>
      <div className="card"><h2>How each cost is calculated (30-day month = 720 h)</h2>
        <ul>
          <li><b>IaaS on-demand:</b> every VM size is tried; sum of instances each hour × hourly price × 30 days; cheapest size shown.</li>
          <li><b>IaaS reserved:</b> {RATE_CARD.reservedDiscount * 100}% off, billed for all {SYSTEM.hoursPerMonth} hours, sized for the peak hour.</li>
          <li><b>PaaS:</b> ₹{RATE_CARD.paas.pricePerHour}/h per instance of {RATE_CARD.paas.capacity} req/s, scaled one instance at a time each hour.</li>
          <li><b>SaaS:</b> users × ₹{RATE_CARD.saas.pricePerUserPerMonth}. Storage and transfer are included in the subscription: {String(ASSUMPTIONS.saasIncludesStorageTransfer)}.</li>
          <li><b>On-premise:</b> servers for the peak hour × (₹{RATE_CARD.onPrem.capex.toLocaleString("en-IN")} ÷ {RATE_CARD.onPrem.amortMonths} + ₹{RATE_CARD.onPrem.upkeepPerMonth.toLocaleString("en-IN")}). No per-GB cloud charges: {String(!ASSUMPTIONS.onPremChargesStorageTransfer)}.</li>
          <li><b>Storage</b> ₹{RATE_CARD.storagePerGbMonth}/GB-month and <b>transfer</b> ₹{RATE_CARD.transferPerGbOut}/GB are added to IaaS and PaaS.</li>
        </ul>
      </div>
      <div className="card"><h2>Elasticity simulator</h2>
        <ul>
          <li>Fixed provisioning = peak-hour instances running all 24 hours. Waste % = (fixed instance-hours − needed instance-hours) ÷ fixed instance-hours.</li>
          <li>Because of the 1-hour scale-up delay, instances ordered in hour h−1 serve from hour h. If demand rises, the hour of the rise has fewer instances than needed: that is an <b>SLA breach hour</b>. Hour 0 is assumed warm.</li>
          <li><b>Mixed plan:</b> r reserved instances (always on, 40% off) + on-demand for anything above r. All r from 0 to peak and all VM sizes are tried; the cheapest is shown.</li>
          <li><b>Break-even:</b> cumulative on-prem (₹2,40,000 up-front per server + monthly upkeep) against the cheapest cloud option; first month on-prem is lower.</li>
        </ul>
      </div>
    </>
  );
}
