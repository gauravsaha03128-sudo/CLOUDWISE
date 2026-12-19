"use client";
import { useState } from "react";
import Results from "./components/Results";
import { TEMPLATES } from "@/lib/templates";

const blank = { name: "", users: 800, storageGb: 100, dataOutGb: 50, needsOsControl: false, dataOnCampus: false, customApp: true, sharedWithOthers: false };

export default function Home() {
  const [f, setF] = useState(blank);
  const [template, setTemplate] = useState("college-erp");
  const [curve, setCurve] = useState(TEMPLATES["college-erp"].curve.map(String));
  const [errors, setErrors] = useState([]);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [nl, setNl] = useState("");
  const [note, setNote] = useState("");
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));

  const pickTemplate = (t) => { setTemplate(t); if (t !== "custom") setCurve(TEMPLATES[t].curve.map(String)); };
  const payload = () => ({
    ...f, users: f.users === "" ? "" : Number(f.users), storageGb: f.storageGb === "" ? "" : Number(f.storageGb), dataOutGb: f.dataOutGb === "" ? "" : Number(f.dataOutGb),
    curve: curve.map((v) => (v === "" ? NaN : Number(v))).map((v) => (Number.isNaN(v) ? "bad" : v)),
  });
  async function call(url, then) {
    setBusy(true); setErrors([]);
    try {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload()) });
      const j = await r.json();
      if (!r.ok) setErrors(j.errors || ["Something went wrong."]); else then(j);
    } catch { setErrors(["Network error. Is the server running?"]); }
    setBusy(false);
  }
  const estimate = () => call("/api/estimate", (j) => setData(j));
  const save = () => call("/api/scenarios", (j) => { window.location.href = j.url; });

  async function parseNl() {
    setNote(""); setErrors([]);
    const r = await fetch("/api/parse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: nl }) });
    const j = await r.json();
    if (!r.ok) return setErrors(j.errors);
    const { template: t, ...rest } = j.fields;
    setF((p) => ({ ...p, ...rest }));
    if (t && TEMPLATES[t]) pickTemplate(t);
    setNote(`Form filled from your description (${j.source === "huggingface" ? "Hugging Face AI" : "built-in parser"}). Check the values, then press Estimate.`);
  }

  return (
    <>
      <h1>Cloud service-model &amp; cost advisor</h1>
      <p className="muted">Describe your startup workload. All prices come from the fictional ABES Cloud rate card; nothing is really charged.</p>

      <div className="card noprint">
        <h2>✨ Describe it in plain English (AI bonus)</h2>
        <div className="row"><input type="text" style={{ flex: 1, minWidth: 260 }} value={nl} onChange={(e) => setNl(e.target.value)} placeholder="e.g. A food delivery app for 2000 users, 300 GB storage, 80 GB data out, data must stay on campus" />
          <button className="alt" onClick={parseNl}>Fill the form</button></div>
        {note && <p className="muted">{note}</p>}
      </div>

      <div className="card noprint">
        <h2>Workload</h2>
        {errors.length > 0 && <div className="error">{errors.map((e, i) => <div key={i}>• {e}</div>)}</div>}
        <div className="grid g4">
          <div><label>Scenario name (optional)</label><input type="text" value={f.name} onChange={(e) => set("name", e.target.value)} /></div>
          <div><label>Users</label><input type="number" min="1" value={f.users} onChange={(e) => set("users", e.target.value)} /></div>
          <div><label>Storage (GB)</label><input type="number" min="0" value={f.storageGb} onChange={(e) => set("storageGb", e.target.value)} /></div>
          <div><label>Data out per month (GB)</label><input type="number" min="0" value={f.dataOutGb} onChange={(e) => set("dataOutGb", e.target.value)} /></div>
        </div>
        <div className="grid g2" style={{ margin: "14px 0" }}>
          <label className="check"><input type="checkbox" checked={f.needsOsControl} onChange={(e) => set("needsOsControl", e.target.checked)} /> OS-level control needed</label>
          <label className="check"><input type="checkbox" checked={f.dataOnCampus} onChange={(e) => set("dataOnCampus", e.target.checked)} /> Data must stay on campus</label>
          <label className="check"><input type="checkbox" checked={f.customApp} onChange={(e) => set("customApp", e.target.checked)} /> I have my own application code</label>
          <label className="check"><input type="checkbox" checked={f.sharedWithOthers} onChange={(e) => set("sharedWithOthers", e.target.checked)} /> Infrastructure shared with other startups/institutions</label>
        </div>
        <label>24-hour traffic curve (requests per second for each hour)</label>
        <select value={template} onChange={(e) => pickTemplate(e.target.value)} style={{ maxWidth: 360, marginBottom: 10 }}>
          {Object.entries(TEMPLATES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
          <option value="custom">Custom (edit the values)</option>
        </select>
        <div className="curve">
          {curve.map((v, h) => (
            <div key={h}><span>{String(h).padStart(2, "0")}h</span>
              <input type="number" min="0" value={v} onChange={(e) => { const c = [...curve]; c[h] = e.target.value; setCurve(c); setTemplate("custom"); }} /></div>
          ))}
        </div>
        <div className="row" style={{ marginTop: 16 }}>
          <button onClick={estimate} disabled={busy}>{busy ? "Working…" : "Estimate"}</button>
          <button className="alt" onClick={save} disabled={busy}>Save scenario</button>
        </div>
      </div>
      {data && <Results data={data} />}
    </>
  );
}
