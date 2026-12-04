"use client";

import { useState } from "react";
import ReporteOperativoContenido from "./Contenido";

type Preset = "hoy" | "ayer" | "7" | "30" | "";

function fechaLocal(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function ReporteOperativoPage() {
  const [preset, setPreset] = useState<Preset>("7");
  const [desde, setDesde] = useState(() => { const d = new Date(); d.setDate(d.getDate() - 6); return fechaLocal(d); });
  const [hasta, setHasta] = useState(fechaLocal(new Date()));

  function aplicarPreset(p: Preset) {
    const h = new Date(); const d = new Date();
    if (p === "hoy") { /* d = hoy */ }
    else if (p === "ayer") { d.setDate(h.getDate() - 1); h.setDate(h.getDate() - 1); }
    else if (p === "7") d.setDate(h.getDate() - 6);
    else if (p === "30") d.setDate(h.getDate() - 29);
    setDesde(fechaLocal(d)); setHasta(fechaLocal(h)); setPreset(p);
  }

  const inp = { padding: "7px 8px", borderRadius: 8, border: "1px solid var(--sc-card-line)", background: "var(--sc-content)", color: "var(--sc-text)" } as React.CSSProperties;
  const imprimirHref = `/reporte-operativo/imprimir?desde=${encodeURIComponent(desde)}&hasta=${encodeURIComponent(hasta)}`;

  return (
    <div>
      <div style={{ display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap", marginBottom: 14 }}>
        <div>
          <div style={{ fontSize: 12, color: "var(--sc-text-soft)", marginBottom: 4 }}>Periodo</div>
          <div style={{ display: "flex", gap: 6 }}>
            {([["hoy", "Hoy"], ["ayer", "Ayer"], ["7", "7 días"], ["30", "30 días"]] as [Preset, string][]).map(([k, lbl]) => (
              <button key={k} onClick={() => aplicarPreset(k)} style={{ padding: "7px 12px", borderRadius: 9, border: preset === k ? "1.5px solid var(--sc-btn,#f4a03f)" : "1px solid var(--sc-card-line)", background: preset === k ? "var(--sc-btn,#f4a03f)" : "transparent", color: preset === k ? "#fff" : "var(--sc-text)", cursor: "pointer", fontSize: 13 }}>{lbl}</button>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <input type="date" value={desde} onChange={(e) => { setDesde(e.target.value); setPreset(""); }} style={inp} />
          <span style={{ color: "var(--sc-text-faint)" }}>—</span>
          <input type="date" value={hasta} onChange={(e) => { setHasta(e.target.value); setPreset(""); }} style={inp} />
        </div>
        <a href={imprimirHref} target="_blank" rel="noopener noreferrer" style={{ marginLeft: "auto", padding: "8px 14px", borderRadius: 9, border: "1px solid var(--sc-btn,#f4a03f)", color: "var(--sc-btn,#f4a03f)", cursor: "pointer", fontSize: 13, fontWeight: 700, textDecoration: "none" }}>🖨 Imprimir / PDF</a>
      </div>

      <h2 style={{ margin: "0 0 2px" }}>Reporte de operación</h2>
      <ReporteOperativoContenido desde={desde} hasta={hasta} />
    </div>
  );
}
