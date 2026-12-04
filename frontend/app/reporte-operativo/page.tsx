"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

// Reporte de operación para supervisor / coordinador: resumen de cómo estuvo el
// día o la semana — incidentes (CAD), bitácora de seguridad (rondines) y novedades,
// con breves detalles. Respeta el acotamiento por cliente (RLS): cada quien ve lo
// suyo. Datos en vivo por rango de fechas.

type Preset = "hoy" | "ayer" | "7" | "30" | "";

function fechaLocal(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function dur(ms: number): string {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return `${h} h${r ? ` ${r} min` : ""}`;
}
function nom(p: any): string {
  return p?.persona ? `${p.persona.nombre ?? ""} ${p.persona.apellido_paterno ?? ""}`.trim() : "";
}
const PRIOR = { alta: "#e23b53", media: "#d98a2b", baja: "#1f9d5c" } as Record<string, string>;
const DESP_LABEL: Record<string, string> = { recibida: "Recibida", despachada: "Despachada", en_atencion: "En atención", resuelta: "Resuelta" };

function Tile({ t, v, s, c }: { t: string; v: string | number; s?: string; c?: string }) {
  return (
    <div style={{ border: "1px solid var(--sc-card-line)", borderRadius: 12, padding: "12px 14px", background: "var(--sc-content)", minWidth: 150, flex: 1 }}>
      <div style={{ fontSize: 12, color: "var(--sc-text-soft)" }}>{t}</div>
      <div style={{ fontSize: 26, fontWeight: 800, color: c ?? "var(--sc-text)", lineHeight: 1.1, marginTop: 2 }}>{v}</div>
      {s && <div style={{ fontSize: 11.5, color: "var(--sc-text-faint)" }}>{s}</div>}
    </div>
  );
}

export default function ReporteOperativoPage() {
  const hoy = new Date();
  const [preset, setPreset] = useState<Preset>("7");
  const [desde, setDesde] = useState(() => { const d = new Date(); d.setDate(d.getDate() - 6); return fechaLocal(d); });
  const [hasta, setHasta] = useState(fechaLocal(hoy));
  const [inc, setInc] = useState<any[]>([]);
  const [ron, setRon] = useState<any[]>([]);
  const [cargando, setCargando] = useState(true);

  function aplicarPreset(p: Preset) {
    const h = new Date(); const d = new Date();
    if (p === "hoy") { /* d = hoy */ }
    else if (p === "ayer") { d.setDate(h.getDate() - 1); h.setDate(h.getDate() - 1); }
    else if (p === "7") d.setDate(h.getDate() - 6);
    else if (p === "30") d.setDate(h.getDate() - 29);
    setDesde(fechaLocal(d)); setHasta(fechaLocal(h)); setPreset(p);
  }

  const cargar = useCallback(async () => {
    setCargando(true);
    const desdeIso = new Date(desde + "T00:00:00").toISOString();
    const hastaIso = new Date(hasta + "T23:59:59.999").toISOString();
    const [ri, rr] = await Promise.all([
      supabase.from("llamadas_cad")
        .select("id, folio, tipo, prioridad, estatus, estado_despacho, fecha_recepcion, fecha_cierre, direccion, sitio:sitios(nombre)")
        .gte("fecha_recepcion", desdeIso).lte("fecha_recepcion", hastaIso)
        .order("fecha_recepcion", { ascending: false }).limit(5000),
      supabase.from("rondines")
        .select("id, fecha_hora, dentro_geocerca, novedad, tipo_evento, personal:personal(numero_placa, persona:personas(nombre, apellido_paterno)), punto:puntos_control(nombre, sitio:sitios(nombre))")
        .gte("fecha_hora", desdeIso).lte("fecha_hora", hastaIso)
        .order("fecha_hora", { ascending: false }).limit(5000),
    ]);
    setInc((ri.data as any[]) ?? []);
    setRon((rr.data as any[]) ?? []);
    setCargando(false);
  }, [desde, hasta]);

  useEffect(() => { const t = setTimeout(() => cargar(), 200); return () => clearTimeout(t); }, [cargar]);

  const r = useMemo(() => {
    // Incidentes
    const cerrado = (l: any) => l.estatus === "cerrado" || l.estado_despacho === "resuelta";
    const cerrados = inc.filter(cerrado);
    const prioridad = { alta: 0, media: 0, baja: 0 } as Record<string, number>;
    const despacho = { recibida: 0, despachada: 0, en_atencion: 0, resuelta: 0 } as Record<string, number>;
    const tipos = new Map<string, number>();
    inc.forEach((l) => {
      if (l.prioridad in prioridad) prioridad[l.prioridad]++;
      if (l.estado_despacho in despacho) despacho[l.estado_despacho]++;
      const t = l.tipo ?? "Sin tipo"; tipos.set(t, (tipos.get(t) ?? 0) + 1);
    });
    const conCierre = cerrados.filter((l) => l.fecha_cierre);
    const promMs = conCierre.length
      ? conCierre.reduce((a, l) => a + (new Date(l.fecha_cierre).getTime() - new Date(l.fecha_recepcion).getTime()), 0) / conCierre.length
      : null;
    const criticos = inc.filter((l) => l.prioridad === "alta" && !cerrado(l));
    const topTipos = [...tipos.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);

    // Rondines / bitácora
    const dentro = ron.filter((x) => x.dentro_geocerca === true).length;
    const fuera = ron.filter((x) => x.dentro_geocerca === false).length;
    const esNovedad = (x: any) => x.novedad && !/^sin novedad/i.test(String(x.novedad).trim());
    const novedades = ron.filter(esNovedad);
    const porSitioR = new Map<string, number>();
    ron.forEach((x) => { const s = x.punto?.sitio?.nombre ?? "Sin sitio"; porSitioR.set(s, (porSitioR.get(s) ?? 0) + 1); });
    const topSitiosR = [...porSitioR.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
    const guardiasRon = new Set(ron.map((x) => x.personal?.numero_placa ?? JSON.stringify(x.personal)).filter(Boolean)).size;

    return {
      incTotal: inc.length, cerrados: cerrados.length, activos: inc.filter((l) => l.estatus === "activo" && !cerrado(l)).length,
      cancelados: inc.filter((l) => l.estatus === "cancelado").length,
      prioridad, despacho, promMs, criticos, topTipos,
      ronTotal: ron.length, dentro, fuera, novedades, topSitiosR, guardiasRon,
    };
  }, [inc, ron]);

  const pctFuera = r.ronTotal ? Math.round((r.fuera / (r.dentro + r.fuera || 1)) * 100) : 0;

  return (
    <div>
      <style>{`@media print { .no-print { display: none !important; } }`}</style>

      <div className="no-print" style={{ display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap", marginBottom: 14 }}>
        <div>
          <div style={{ fontSize: 12, color: "var(--sc-text-soft)", marginBottom: 4 }}>Periodo</div>
          <div style={{ display: "flex", gap: 6 }}>
            {([["hoy", "Hoy"], ["ayer", "Ayer"], ["7", "7 días"], ["30", "30 días"]] as [Preset, string][]).map(([k, lbl]) => (
              <button key={k} onClick={() => aplicarPreset(k)} style={{ padding: "7px 12px", borderRadius: 9, border: preset === k ? "1.5px solid var(--sc-btn,#f4a03f)" : "1px solid var(--sc-card-line)", background: preset === k ? "var(--sc-btn,#f4a03f)" : "transparent", color: preset === k ? "#fff" : "var(--sc-text)", cursor: "pointer", fontSize: 13 }}>{lbl}</button>
            ))}
          </div>
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <input type="date" value={desde} onChange={(e) => { setDesde(e.target.value); setPreset(""); }} style={{ padding: "7px 8px", borderRadius: 8, border: "1px solid var(--sc-card-line)", background: "var(--sc-content)", color: "var(--sc-text)" }} />
          <span style={{ color: "var(--sc-text-faint)" }}>—</span>
          <input type="date" value={hasta} onChange={(e) => { setHasta(e.target.value); setPreset(""); }} style={{ padding: "7px 8px", borderRadius: 8, border: "1px solid var(--sc-card-line)", background: "var(--sc-content)", color: "var(--sc-text)" }} />
        </div>
        <button onClick={() => window.print()} style={{ marginLeft: "auto", padding: "8px 14px", borderRadius: 9, border: "1px solid var(--sc-card-line)", background: "transparent", color: "var(--sc-text-soft)", cursor: "pointer", fontSize: 13 }}>🖨 Imprimir</button>
      </div>

      <h2 style={{ margin: "0 0 2px" }}>Reporte de operación</h2>
      <p className="dash-sub" style={{ marginTop: 0 }}>
        Del <b>{desde}</b> al <b>{hasta}</b>{cargando ? " · cargando…" : ""}.
        {!cargando && <> Resumen: <b>{r.incTotal}</b> incidentes ({r.cerrados} cerrados), <b>{r.ronTotal}</b> rondines ({r.novedades.length} con novedad).</>}
      </p>

      {/* INCIDENTES */}
      <h3 style={{ marginTop: 18 }}>Incidentes (Central de Despacho)</h3>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
        <Tile t="Total de incidentes" v={r.incTotal} s={`${r.activos} abiertos · ${r.cerrados} cerrados`} />
        <Tile t="Prioridad alta" v={r.prioridad.alta} c="#e23b53" s={`media ${r.prioridad.media} · baja ${r.prioridad.baja}`} />
        <Tile t="Resueltos / cerrados" v={r.cerrados} c="#1f9d5c" />
        <Tile t="Tiempo prom. de atención" v={r.promMs != null ? dur(r.promMs) : "—"} s="recepción → cierre" />
        <Tile t="Críticos sin resolver" v={r.criticos.length} c={r.criticos.length ? "#e23b53" : undefined} />
      </div>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 260 }}>
          <div className="dash-sub" style={{ marginBottom: 4 }}>Por estado de despacho</div>
          <table style={{ width: "100%" }}><tbody>
            {Object.entries(r.despacho).map(([k, v]) => (
              <tr key={k}><td style={{ padding: "3px 0" }}>{DESP_LABEL[k] ?? k}</td><td style={{ textAlign: "right", fontWeight: 700 }}>{v}</td></tr>
            ))}
          </tbody></table>
        </div>
        <div style={{ flex: 1, minWidth: 260 }}>
          <div className="dash-sub" style={{ marginBottom: 4 }}>Tipos más frecuentes</div>
          <table style={{ width: "100%" }}><tbody>
            {r.topTipos.length === 0 ? <tr><td className="dash-sub">Sin incidentes en el periodo.</td></tr> :
              r.topTipos.map(([t, n]) => (<tr key={t}><td style={{ padding: "3px 0" }}>{t}</td><td style={{ textAlign: "right", fontWeight: 700 }}>{n}</td></tr>))}
          </tbody></table>
        </div>
      </div>
      {r.criticos.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div className="dash-sub" style={{ marginBottom: 4 }}>Incidentes críticos sin resolver (prioridad alta)</div>
          <table style={{ width: "100%", fontSize: 13 }}>
            <thead><tr><th style={{ textAlign: "left" }}>Folio</th><th style={{ textAlign: "left" }}>Tipo</th><th style={{ textAlign: "left" }}>Sitio</th><th style={{ textAlign: "left" }}>Recepción</th></tr></thead>
            <tbody>
              {r.criticos.slice(0, 12).map((l) => (
                <tr key={l.id}><td>{l.folio ?? "—"}</td><td>{l.tipo ?? "—"}</td><td>{l.sitio?.nombre ?? l.direccion ?? "—"}</td><td>{new Date(l.fecha_recepcion).toLocaleString("es-MX")}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* RONDINES / BITÁCORA */}
      <h3 style={{ marginTop: 22 }}>Bitácora de seguridad (rondines)</h3>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
        <Tile t="Lecturas de rondín" v={r.ronTotal} s={`${r.guardiasRon} guardias`} />
        <Tile t="Dentro de geocerca" v={r.dentro} c="#1f9d5c" />
        <Tile t="Fuera de rango" v={r.fuera} c={r.fuera ? "#e23b53" : undefined} s={`${pctFuera}% de las validadas`} />
        <Tile t="Con novedad / hallazgo" v={r.novedades.length} c={r.novedades.length ? "#d98a2b" : undefined} />
      </div>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 260 }}>
          <div className="dash-sub" style={{ marginBottom: 4 }}>Rondines por sitio</div>
          <table style={{ width: "100%" }}><tbody>
            {r.topSitiosR.length === 0 ? <tr><td className="dash-sub">Sin rondines en el periodo.</td></tr> :
              r.topSitiosR.map(([s, n]) => (<tr key={s}><td style={{ padding: "3px 0" }}>{s}</td><td style={{ textAlign: "right", fontWeight: 700 }}>{n}</td></tr>))}
          </tbody></table>
        </div>
      </div>
      {r.novedades.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <div className="dash-sub" style={{ marginBottom: 4 }}>Novedades reportadas en rondines</div>
          <table style={{ width: "100%", fontSize: 13 }}>
            <thead><tr><th style={{ textAlign: "left" }}>Fecha/hora</th><th style={{ textAlign: "left" }}>Sitio · punto</th><th style={{ textAlign: "left" }}>Guardia</th><th style={{ textAlign: "left" }}>Novedad</th></tr></thead>
            <tbody>
              {r.novedades.slice(0, 20).map((x) => (
                <tr key={x.id}>
                  <td style={{ whiteSpace: "nowrap" }}>{new Date(x.fecha_hora).toLocaleString("es-MX")}</td>
                  <td>{x.punto?.sitio?.nombre ?? "—"}{x.punto?.nombre ? ` · ${x.punto.nombre}` : ""}</td>
                  <td>{nom(x.personal) || "—"}</td>
                  <td>{x.novedad}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {r.novedades.length > 20 && <p className="dash-sub">…y {r.novedades.length - 20} más.</p>}
        </div>
      )}
    </div>
  );
}
