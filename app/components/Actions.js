"use client";
import { useState } from "react";
export default function Actions() {
  const [copied, setCopied] = useState(false);
  return (
    <div className="row noprint" style={{ marginBottom: 14 }}>
      <button onClick={() => window.print()}>⬇ Export as PDF</button>
      <button className="alt" onClick={() => { navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied!" : "Copy share link"}</button>
      <span className="muted">Tip: in the print dialog choose “Save as PDF”.</span>
    </div>
  );
}
