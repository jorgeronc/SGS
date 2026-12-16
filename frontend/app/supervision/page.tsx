"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import MapaReportes, { type ReporteMapa } from "@/app/components/MapaReportes";
import SesionesRondinPage from "@/app/rondines/sesiones/page";
import { rangoDiaLocal, hoyLocal } from "@/lib/fechas";

function nombreGuardia(p: any): string {
  const x = p?.persona ?? p;
  return x ? `${x.nombre ?? ""} ${x.apellido_paterno ?? ""} ${x.apellido_materno ?? ""}`.trim() : "—";
}
const conNovedad = (n: string | null) => !!n && n.trim() !== "" && n.trim().toLowerCase() !== "sin novedad";
const PAL = ["#1e88e5", "#8e24aa", "#00897b", "#f4511e", "#3949ab", "#c0ca33", "#00acc1", "#6d4c41"];

interface Paso {
  id: string; fecha_hora: string; latitud: number | null; longitud: number | null; novedad: string | null;
  personalId: string; guardia: string; punto: string; sitio: string;
  dentro: boolean | null; distancia: number | null; metodo: string | null;
  diferido: boolean; registradoEn: string | null;
}

// Supervisión de rondín (pestaña "En vivo"): filtros en cascada (fecha → cliente →
// sitio → guardia opcional); mapa con puntos por guardia (clic → registro) e
// historial agrupado por sitio y guardia, colapsable.
function SupervisionEnVivo() {
  const [fecha, setFecha] = useState(hoyLocal());
  const [clientes, setClientes] = useState<any[]>([]);
  const [sitios, setSitios] = useState<any[]>([]);
  const [guardias, setGuardias] = useState<any[]>([]);
  const [clienteId, setClienteId] = useState("");
  const [sitioId, setSitioId] = useState("");
  const [guardiaId, setGuardiaId] = useState("");
  const [pasos, setPasos] = useState<Paso[]>([]);
  const [ruta, setRuta] = useState<[number, number][]>([]);
  const [cargando, setCargando] = useState(false);
  const [abiertos, setAbiertos] = useState<Set<string>>(new Set());

  useEffect(() => {
    supabase.from("clientes").select("id, razon_social").eq("estatus", "activo").order("razon_social")
      .then(({ data }) => setClientes((data as any[]) ?? []));
    supabase.from("personal").select("id, persona:personas(nombre, apellido_paterno, apellido_materno)")
      .eq("estatus", "activo").eq("estado_laboral", "activo")
      .then(({ data }) => setGuardias((data as any[]) ?? []));
  }, []);

  // Cliente → sitios.
  useEffect(() => {
    setSitioId("");
    if (!clienteId) { setSitios([]); return; }
    supabase.from("sitios").select("id, nombre").eq("cliente_id", clienteId).eq("estatus", "activo").order("nombre")
      .then(({ data }) => setSitios((data as any[]) ?? []));
  }, [clienteId]);

  // Filtros → resultados (requiere fecha + sitio).
  useEffect(() => {
    if (!sitioId) { setPasos([]); setRuta([]); return; }
    (async () => {
      setCargando(true);
      const { desde, hasta } = rangoDiaLocal(fecha); // día local Monterrey (ver lib/fechas)
      const { data: pts } = await supabase.from("puntos_control").select("id").eq("sitio_id", sitioId).eq("estatus", "activo");
      const ids = ((pts as any[]) ?? []).map((p) => p.id);
      if (ids.length === 0) { setPasos([]); setRuta([]); setCargando(false); return; }
      let q = supabase.from("rondines")
        .select("id, fecha_hora, latitud, longitud, novedad, personal_id, distancia_m, dentro_geocerca, metodo, datos_adicionales, creado_en, punto:puntos_control(nombre, sitio:sitios(nombre)), guardia:personal(persona:personas(nombre, apellido_paterno, apellido_materno))")
        .in("punto_id", ids).eq("estatus", "activo")
        .gte("fecha_hora", desde).lte("fecha_hora", hasta).order("fecha_hora", { ascending: true });
      if (guardiaId) q = q.eq("personal_id", guardiaId);
      const { data } = await q;
      setPasos(((data as any[]) ?? []).map((r) => ({
        id: r.id, fecha_hora: r.fecha_hora, latitud: r.latitud, longitud: r.longitud, novedad: r.novedad,
        personalId: r.personal_id, guardia: nombreGuardia(r.guardia), punto: r.punto?.nombre ?? "Punto", sitio: r.punto?.sitio?.nombre ?? "—",
        dentro: r.dentro_geocerca, distancia: r.distancia_m, metodo: r.metodo,
        diferido: !!r.datos_adicionales?.diferido, registradoEn: r.creado_en ?? null,
      })));

      if (guardiaId) {
        const { data: rec } = await supabase.from("recorrido_gps").select("latitud, longitud")
          .eq("personal_id", guardiaId).gte("fecha_hora", desde).lte("fecha_hora", hasta).order("fecha_hora", { ascending: true });
        setRuta(((rec as any[]) ?? []).filter((p) => p.latitud != null && p.longitud != null).map((p) => [Number(p.latitud), Number(p.longitud)] as [number, number]));
      } else setRuta([]);
      setCargando(false);
    })();
  }, [fecha, sitioId, guardiaId]);

  // Color por guardia (rojo si novedad).
  const colorGuardia = useMemo(() => {
    const ids = Array.from(new Set(pasos.map((p) => p.personalId)));
    const m: Record<string, string> = {};
    ids.forEach((id, i) => { m[id] = PAL[i % PAL.length]; });
    return m;
  }, [pasos]);

  // Número y color por check, iguales en el mapa y en el historial (correspondencia).
  // El número es el orden temporal global (pasos ya viene ordenado por fecha_hora).
  const ordenPorId = useMemo(() => {
    const m: Record<string, number> = {};
    pasos.forEach((p, i) => { m[p.id] = i + 1; });
    return m;
  }, [pasos]);
  const colorPaso = (p: Paso) => (conNovedad(p.novedad) || p.dentro === false) ? "#d32f2f" : (colorGuardia[p.personalId] ?? "#f4a03f");

  const reportes = useMemo<ReporteMapa[]>(() => pasos.filter((p) => p.latitud != null && p.longitud != null).map((p) => ({
    id: p.id, folio: `#${ordenPorId[p.id]}`, orden: ordenPorId[p.id],
    titulo: `👷 ${p.guardia}<br>${p.punto} · ${new Date(p.fecha_hora).toLocaleString()}${conNovedad(p.novedad) ? `<br>⚠ ${p.novedad}` : ""}${p.dentro === false ? `<br>⚠ Fuera de rango (${p.distancia ?? "?"} m)` : ""}`,
    latitud: Number(p.latitud), longitud: Number(p.longitud), href: `/rondines/${p.id}`,
    color: colorPaso(p),
  })), [pasos, colorGuardia, ordenPorId]);

  // Agrupado: sitio → guardia → pasos.
  const grupos = useMemo(() => {
    const g: Record<string, Record<string, Paso[]>> = {};
    for (const p of pasos) { (g[p.sitio] ??= {})[p.guardia] ??= []; g[p.sitio][p.guardia].push(p); }
    return g;
  }, [pasos]);

  function toggle(k: string) { setAbiertos((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; }); }
  const novedades = pasos.filter((p) => conNovedad(p.novedad)).length;
  // PDF: por guardia si hay uno elegido; si no, por sitio (todos los guardias).
  const pdfHref = guardiaId
    ? `/supervision/imprimir?guardia=${guardiaId}&fecha=${fecha}`
    : sitioId ? `/supervision/imprimir?sitio=${sitioId}&fecha=${fecha}` : "#";

  return (
    <main className="contenedor">
      <h2 style={{ marginBottom: 4 }}>Supervisión de rondín</h2>

      {/* Filtros fijos (sticky) */}
      <div style={{ position: "sticky", top: 0, zIndex: 6, background: "var(--sc-surface, #fff)", padding: "8px 0 12px", borderBottom: "1px solid var(--sc-card-line, #e2e6ec)" }}>
        <div className="form-fila" style={{ alignItems: "flex-end", flexWrap: "wrap", gap: 10 }}>
          <label className="dash-sub" style={{ display: "flex", flexDirection: "column" }}>Fecha
            <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </label>
          <label className="dash-sub" style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 180 }}>Cliente
            <select value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
              <option value="">— Cliente —</option>
              {clientes.map((c) => <option key={c.id} value={c.id}>{c.razon_social}</option>)}
            </select>
          </label>
          <label className="dash-sub" style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 180 }}>Sitio
            <select value={sitioId} onChange={(e) => setSitioId(e.target.value)} disabled={!clienteId}>
              <option value="">{clienteId ? "— Sitio —" : "elige cliente"}</option>
              {sitios.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </select>
          </label>
          <label className="dash-sub" style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 180 }}>Guardia (opcional)
            <select value={guardiaId} onChange={(e) => setGuardiaId(e.target.value)}>
              <option value="">— Todos —</option>
              {guardias.map((g) => <option key={g.id} value={g.id}>{nombreGuardia(g)}</option>)}
            </select>
          </label>
          <a href={pdfHref} target="_blank" rel="noopener noreferrer" className="cad-mapbtn"
             style={{ pointerEvents: sitioId ? "auto" : "none", opacity: sitioId ? 1 : 0.5 }}
             title={guardiaId ? "PDF del guardia" : "PDF del sitio (todos los guardias)"}>🖨️ PDF ↗</a>
        </div>
        {sitioId && (
          <div style={{ display: "flex", gap: 16, marginTop: 8, fontSize: 13, color: "#555" }}>
            <span><b>{pasos.length}</b> lecturas</span>
            <span style={{ color: novedades ? "#b00020" : undefined }}><b>{novedades}</b> con novedad</span>
            {guardiaId && <span><b>{ruta.length}</b> puntos GPS (trayecto)</span>}
          </div>
        )}
      </div>

      {/* Resultados */}
      {!sitioId ? (
        <p className="dash-sub" style={{ marginTop: 16 }}>Elige fecha, cliente y sitio para ver el recorrido. El guardia es opcional (por defecto se muestran todos).</p>
      ) : cargando ? (
        <p style={{ marginTop: 16 }}>Cargando…</p>
      ) : (
        <>
          <div className="mapcard" style={{ marginTop: 12 }}>
            <MapaReportes reportes={reportes} ruta={ruta} className="mapbox-dash" />
          </div>

          <h3 style={{ marginTop: 18 }}>Historial del recorrido</h3>
          {pasos.length === 0 ? (
            <p className="dash-sub">Sin lecturas de rondín para este filtro.</p>
          ) : (
            <div>
              {Object.entries(grupos).map(([sitio, porGuardia]) => (
                <div key={sitio} style={{ marginBottom: 14 }}>
                  <div style={{ fontWeight: 800, color: "#0b3d66", margin: "6px 0" }}>📍 {sitio}</div>
                  {Object.entries(porGuardia).map(([guardia, items]) => {
                    const k = `${sitio}||${guardia}`;
                    const abierto = abiertos.has(k);
                    const nov = items.filter((p) => conNovedad(p.novedad)).length;
                    return (
                      <div key={k} style={{ border: "1px solid var(--sc-card-line, #e2e6ec)", borderRadius: 8, marginBottom: 8, overflow: "hidden" }}>
                        <button onClick={() => toggle(k)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", background: "var(--sc-surface-2, #f7f9fb)", border: "none", cursor: "pointer", textAlign: "left" }}>
                          <span style={{ transform: abierto ? "rotate(90deg)" : "none", transition: "transform .15s", color: "#888" }}>▶</span>
                          <b style={{ flex: 1, color: "var(--sc-text, #16202c)" }}>👷 {guardia}</b>
                          <span style={{ fontSize: 12, color: "#666" }}>{items.length} lecturas</span>
                          {nov > 0 && <span className="cad-pill" style={{ background: "#d32f2f", color: "#fff", fontSize: 11 }}>{nov} novedad</span>}
                        </button>
                        {abierto && (
                          <ol className="cad-timeline" style={{ padding: "12px 16px 6px" }}>
                            {items.map((p) => (
                              <li key={p.id} className="cad-tl-item">
                                <span className="cad-tl-dot" style={{ background: colorPaso(p) }} />
                                <div className="cad-tl-body">
                                  <span className="cad-tl-estado">
                                    <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minWidth: 20, height: 20, padding: "0 5px", borderRadius: 10, background: colorPaso(p), color: "#fff", fontSize: 11, fontWeight: 800, marginRight: 6, verticalAlign: "middle" }}>{ordenPorId[p.id]}</span>
                                    {p.punto}
                                  </span>
                                  <span className="cad-tl-meta">
                                    {new Date(p.fecha_hora).toLocaleString()}
                                    {p.metodo ? ` · ${p.metodo === "nfc" ? "NFC" : p.metodo === "manual" ? "Manual" : "QR"}` : ""}
                                    {conNovedad(p.novedad) ? ` · ⚠ ${p.novedad}` : " · Sin novedad"}
                                    {p.dentro === false && <span style={{ color: "#b00020", fontWeight: 700 }}> · ⚠ fuera de rango ({p.distancia ?? "?"} m)</span>}
                                    {p.diferido && (
                                      <span
                                        title={p.registradoEn ? `Capturado ${new Date(p.fecha_hora).toLocaleString()} · sincronizado ${new Date(p.registradoEn).toLocaleString()}` : undefined}
                                        style={{ color: "#8a6d00", fontWeight: 700 }}
                                      > · ⏱ fuera de línea{p.registradoEn ? ` (sincronizado ${new Date(p.registradoEn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})` : ""}</span>
                                    )}
                                    {"  "}<Link href={`/rondines/${p.id}`}>ver registro →</Link>
                                  </span>
                                </div>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}

// Distancia en metros (haversine) para detectar "visitado" (GPS dentro de la geocerca del sitio).
function distanciaM(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000, toR = Math.PI / 180;
  const dLat = (bLat - aLat) * toR, dLng = (bLng - aLng) * toR;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * toR) * Math.cos(bLat * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// Supervisión POR SUPERVISOR: su recorrido GPS del día (traza) sobre los sitios que
// tiene bajo supervisión, marcando cuáles visitó (GPS dentro de la geocerca) y su
// unidad asignada. Para que el coordinador supervise el recorrido "de sitio a sitio".
function SupervisionPorSupervisor() {
  const [fecha, setFecha] = useState(hoyLocal());
  const [sups, setSups] = useState<{ id: string; nombre: string }[]>([]);
  const [supId, setSupId] = useState("");
  const [sitiosSup, setSitiosSup] = useState<any[]>([]);
  const [ruta, setRuta] = useState<[number, number][]>([]);
  const [unidad, setUnidad] = useState<any>(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    (async () => {
      const [{ data: per }, { data: perf }] = await Promise.all([
        supabase.from("personal").select("id, usuario_id, persona:personas(nombre, apellido_paterno, apellido_materno)").eq("estatus", "activo").eq("estado_laboral", "activo"),
        supabase.from("usuarios_perfil").select("id, rol"),
      ]);
      const rol = new Map(((perf as any[]) ?? []).map((x) => [x.id, x.rol]));
      setSups(((per as any[]) ?? []).filter((x) => x.usuario_id && ["supervisor", "coordinador"].includes(rol.get(x.usuario_id))).map((x) => ({ id: x.id, nombre: nombreGuardia(x) })));
    })();
  }, []);

  useEffect(() => {
    if (!supId) { setSitiosSup([]); setRuta([]); setUnidad(null); return; }
    (async () => {
      setCargando(true);
      const { desde, hasta } = rangoDiaLocal(fecha);
      const [{ data: ts }, { data: rec }, { data: u }] = await Promise.all([
        supabase.from("turno_supervisores").select("sitio_id, turno:turnos(fecha, estatus), sitio:sitios(id, nombre, latitud, longitud, radio_geofence_m)").eq("supervisor_personal_id", supId).eq("estatus", "activo"),
        supabase.from("recorrido_gps").select("latitud, longitud, fecha_hora").eq("personal_id", supId).gte("fecha_hora", desde).lte("fecha_hora", hasta).order("fecha_hora", { ascending: true }),
        supabase.from("patrullas").select("numero, marca, modelo, placas").eq("asignado_personal_id", supId).eq("estatus", "activo").limit(1),
      ]);
      const pts = ((rec as any[]) ?? []).filter((p) => p.latitud != null && p.longitud != null);
      setRuta(pts.map((p) => [Number(p.latitud), Number(p.longitud)] as [number, number]));
      const sitios = Array.from(new Map(((ts as any[]) ?? [])
        .filter((r) => r.turno?.fecha === fecha && r.turno?.estatus === "activo" && r.sitio)
        .map((r) => [r.sitio.id, r.sitio])).values());
      const out = sitios.map((s: any) => {
        const radio = (s.radio_geofence_m ?? 150) + 30;
        let visitado = false, ultima: string | null = null;
        if (s.latitud != null && s.longitud != null) {
          for (const p of pts) {
            if (distanciaM(Number(p.latitud), Number(p.longitud), Number(s.latitud), Number(s.longitud)) <= radio) {
              visitado = true; if (!ultima || p.fecha_hora > ultima) ultima = p.fecha_hora;
            }
          }
        }
        return { ...s, visitado, ultima };
      });
      setSitiosSup(out);
      setUnidad(((u as any[]) ?? [])[0] ?? null);
      setCargando(false);
    })();
  }, [fecha, supId]);

  const reportes = useMemo<ReporteMapa[]>(() => sitiosSup.filter((s) => s.latitud != null && s.longitud != null).map((s) => ({
    id: s.id, folio: s.visitado ? "✓" : "—",
    titulo: `📍 <b>${s.nombre}</b><br>${s.visitado ? `✓ Visitado${s.ultima ? ` · ${new Date(s.ultima).toLocaleTimeString()}` : ""}` : "Sin visita registrada"}`,
    latitud: Number(s.latitud), longitud: Number(s.longitud), href: `/sitios/${s.id}`,
    color: s.visitado ? "#1f9d5c" : "#9aa4b2",
  })), [sitiosSup]);

  const visitados = sitiosSup.filter((s) => s.visitado).length;
  const unidadTxt = unidad ? [unidad.numero ? `#${unidad.numero}` : null, [unidad.marca, unidad.modelo].filter(Boolean).join(" "), unidad.placas].filter(Boolean).join(" · ") : null;

  return (
    <main className="contenedor">
      <h2 style={{ marginBottom: 4 }}>Recorrido del supervisor</h2>
      <div className="form-fila" style={{ alignItems: "flex-end", flexWrap: "wrap", gap: 10, marginTop: 8 }}>
        <label className="dash-sub" style={{ display: "flex", flexDirection: "column" }}>Fecha
          <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </label>
        <label className="dash-sub" style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 220 }}>Supervisor
          <select value={supId} onChange={(e) => setSupId(e.target.value)}>
            <option value="">— Elige supervisor —</option>
            {sups.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
          </select>
        </label>
      </div>

      {!supId ? (
        <p className="dash-sub" style={{ marginTop: 16 }}>Elige un supervisor para ver su recorrido GPS del día y los sitios que visitó.</p>
      ) : cargando ? (
        <p style={{ marginTop: 16 }}>Cargando…</p>
      ) : (
        <>
          <div style={{ display: "flex", gap: 16, margin: "10px 0", flexWrap: "wrap", fontSize: 13, color: "#555" }}>
            <span>🎖 Unidad: <b>{unidadTxt ?? "sin unidad asignada"}</b></span>
            <span><b>{visitados}</b>/{sitiosSup.length} sitios visitados</span>
            <span><b>{ruta.length}</b> puntos GPS (trayecto)</span>
          </div>
          <div className="mapcard" style={{ marginTop: 4 }}>
            <MapaReportes reportes={reportes} ruta={ruta} className="mapbox-dash" />
          </div>
          <h3 style={{ marginTop: 18 }}>Sitios bajo supervisión</h3>
          {sitiosSup.length === 0 ? (
            <p className="dash-sub">Este supervisor no tiene sitios asignados en su turno de esa fecha.</p>
          ) : (
            <div>
              {sitiosSup.map((s) => (
                <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", border: "1px solid var(--sc-card-line, #e2e6ec)", borderRadius: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: 16 }}>{s.visitado ? "✅" : "⬜"}</span>
                  <b style={{ flex: 1 }}>{s.nombre}</b>
                  <span className="dash-sub" style={{ fontSize: 12.5 }}>{s.visitado ? `Visitado${s.ultima ? ` · ${new Date(s.ultima).toLocaleTimeString()}` : ""}` : "Sin visita registrada"}</span>
                  <Link href={`/sitios/${s.id}`} style={{ fontSize: 12.5 }}>ver sitio →</Link>
                </div>
              ))}
            </div>
          )}
          <p className="dash-sub" style={{ fontSize: 12, marginTop: 8 }}>Visitado = el GPS del supervisor estuvo dentro de la geocerca del sitio ese día. El trayecto es su recorrido real (recorrido_gps).</p>
        </>
      )}
    </main>
  );
}

// Pantalla unificada del supervisor: pestañas "En vivo" (supervisión por fecha),
// "Sesiones" (sesiones de rondín) y "Supervisores" (recorrido por supervisor).
export default function SupervisionPage() {
  const [tab, setTab] = useState<"envivo" | "sesiones" | "supervisores">("envivo");
  return (
    <>
      <div style={{ padding: "14px 22px 0" }}>
        <div className="sc-tabs">
          <button className={`sc-tab${tab === "envivo" ? " on" : ""}`} onClick={() => setTab("envivo")}>🛰 En vivo</button>
          <button className={`sc-tab${tab === "sesiones" ? " on" : ""}`} onClick={() => setTab("sesiones")}>🧭 Sesiones</button>
          <button className={`sc-tab${tab === "supervisores" ? " on" : ""}`} onClick={() => setTab("supervisores")}>🎖 Supervisores</button>
        </div>
      </div>
      {tab === "envivo" ? <SupervisionEnVivo /> : tab === "sesiones" ? <SesionesRondinPage /> : <SupervisionPorSupervisor />}
    </>
  );
}
