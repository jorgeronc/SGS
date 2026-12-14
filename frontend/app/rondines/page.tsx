"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import ListaMaestra from "@/app/components/ListaMaestra";
import { SelectRelacionEdit } from "@/app/components/Pickers";

const hoyISO = () => new Date().toISOString().slice(0, 10);
function guardiaNombre(g: any) {
  const p = g?.persona;
  return p ? `${p.nombre ?? ""} ${p.apellido_paterno ?? ""} ${p.apellido_materno ?? ""}`.trim() : "—";
}
const conNovedad = (n: string | null) => !!n && n.trim() !== "" && n.trim().toLowerCase() !== "sin novedad";

// Registro MANUAL de un paso (para pruebas / uso de escritorio). En campo, el
// móvil registra el paso al escanear el código del punto (rpc_rondin_marcar).
function NuevoRondin({ onCreado }: { onCreado: () => void }) {
  const [puntos, setPuntos] = useState<any[]>([]);
  const [guardias, setGuardias] = useState<any[]>([]);
  const [f, setF] = useState({ punto_id: "", personal_id: "", novedad: "" });
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    supabase.from("puntos_control").select("id, nombre, codigo, sitio:sitios(nombre)").eq("estatus", "activo").order("nombre")
      .then(({ data }) => setPuntos((data as any[]) ?? []));
    supabase.from("personal").select("id, persona:personas(nombre, apellido_paterno, apellido_materno)")
      .eq("estatus", "activo").eq("estado_laboral", "activo")
      .then(({ data }) => setGuardias((data as any[]) ?? []));
  }, []);

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!f.punto_id) { setError("Elige el punto de control."); return; }
    setCreando(true);
    const { error } = await supabase.from("rondines").insert({
      punto_id: f.punto_id, personal_id: f.personal_id || null, novedad: f.novedad.trim() || null,
    });
    setCreando(false);
    if (error) { setError(error.message); return; }
    onCreado();
  }

  return (
    <form onSubmit={crear}>
      <div className="form-fila">
        <select value={f.punto_id} onChange={(e) => set("punto_id", e.target.value)} required style={{ flex: 2 }}>
          <option value="">— Punto de control —</option>
          {puntos.map((p) => <option key={p.id} value={p.id}>{p.nombre}{p.sitio?.nombre ? ` · ${p.sitio.nombre}` : ""} ({p.codigo})</option>)}
        </select>
        <select value={f.personal_id} onChange={(e) => set("personal_id", e.target.value)} style={{ flex: 2 }}>
          <option value="">— Guardia (opcional) —</option>
          {guardias.map((g) => <option key={g.id} value={g.id}>{guardiaNombre(g)}</option>)}
        </select>
      </div>
      <div className="form-fila">
        <input placeholder="Novedad (o vacío = sin novedad)" value={f.novedad} onChange={(e) => set("novedad", e.target.value)} style={{ flex: 3 }} />
        <button type="submit" disabled={creando}>{creando ? "Registrando…" : "Registrar paso"}</button>
      </div>
      {puntos.length === 0 && <p className="dash-sub">Primero define puntos de control.</p>}
      {error && <p style={{ color: "#b00020" }}>{error}</p>}
    </form>
  );
}

export default function RondinesPage() {
  return (
    <ListaMaestra
      titulo="Rondines"
      subtitulo="Pasos de los guardias por los puntos de control (guard tour)"
      sinEncabezado
      tabla="rondines"
      modulo="rondines"
      orderBy="fecha_hora"
      agruparPor={(r) => r.punto?.sitio?.nombre ?? "Sin sitio"}
      select="id, fecha_hora, novedad, latitud, longitud, distancia_m, dentro_geocerca, metodo, tipo_evento, estatus, creado_en, punto_id, personal_id, punto:puntos_control(nombre, codigo, radio_m, sitio:sitios(nombre, cliente_id, cliente:clientes(razon_social))), guardia:personal(persona:personas(nombre, apellido_paterno, apellido_materno))"
      placeholderBuscar="Buscar punto, sitio, guardia…"
      columnas={[
        { header: "Fecha / hora", celda: (r) => (r.fecha_hora ? new Date(r.fecha_hora).toLocaleString() : "—") },
        { header: "Sitio", celda: (r) => r.punto?.sitio?.nombre ?? "—" },
        { header: "Punto", celda: (r) => r.punto?.nombre ?? "—" },
        { header: "Guardia", celda: (r) => guardiaNombre(r.guardia) },
        { header: "Método", celda: (r) => (r.metodo === "nfc" ? "NFC" : r.metodo === "manual" ? "Manual" : "QR") },
        { header: "Rango", celda: (r) => (r.dentro_geocerca == null
          ? <span style={{ color: "#888" }}>s/GPS</span>
          : r.dentro_geocerca
            ? <span style={{ color: "#0a7c2f" }}>dentro</span>
            : <span style={{ color: "#b00020", fontWeight: 700 }}>FUERA{r.distancia_m != null ? ` (${r.distancia_m} m)` : ""}</span>) },
        { header: "Novedad", celda: (r) => (conNovedad(r.novedad) ? <span style={{ color: "#b00020", fontWeight: 600 }}>{r.novedad}</span> : <span style={{ color: "#0a7c2f" }}>sin novedad</span>) },
      ]}
      textoBusqueda={(r) => `${r.punto?.nombre ?? ""} ${r.punto?.sitio?.nombre ?? ""} ${guardiaNombre(r.guardia)} ${r.novedad ?? ""}`}
      detalleHref={(r) => `/rondines/${r.id}`}
      filtros={[
        { k: "todos", label: "Todos" },
        { k: "hoy", label: "Hoy", test: (r) => !!r.fecha_hora && String(r.fecha_hora).slice(0, 10) === hoyISO() },
        { k: "fuera", label: "Fuera de rango", test: (r) => r.dentro_geocerca === false },
        { k: "novedad", label: "Con novedad", test: (r) => conNovedad(r.novedad) },
      ]}
      quickView={(r) => (
        <>
          <h3 style={{ margin: "0 0 8px" }}>{r.punto?.nombre ?? "Rondín"}</h3>
          <dl className="sc-kv">
            <dt>Fecha / hora</dt><dd>{r.fecha_hora ? new Date(r.fecha_hora).toLocaleString() : "—"}</dd>
            <dt>Sitio</dt><dd>{r.punto?.sitio?.nombre ?? "—"}</dd>
            <dt>Cliente</dt><dd>{r.punto?.sitio?.cliente?.razon_social ?? "—"}</dd>
            <dt>Código</dt><dd><code>{r.punto?.codigo ?? "—"}</code></dd>
            <dt>Guardia</dt><dd>{guardiaNombre(r.guardia)}</dd>
            <dt>Método</dt><dd>{r.metodo === "nfc" ? "NFC" : r.metodo === "manual" ? "Manual" : "QR"}</dd>
            <dt>Rango (geocerca)</dt><dd>
              {r.dentro_geocerca == null ? "Sin dato (sin GPS)" : r.dentro_geocerca
                ? <span style={{ color: "#0a7c2f", fontWeight: 600 }}>Dentro de rango</span>
                : <span style={{ color: "#b00020", fontWeight: 700 }}>FUERA DE RANGO</span>}
              {r.distancia_m != null && ` · a ${r.distancia_m} m${r.punto?.radio_m != null ? ` (radio ${r.punto.radio_m} m)` : ""}`}
            </dd>
            <dt>Novedad</dt><dd>{conNovedad(r.novedad) ? r.novedad : "sin novedad"}</dd>
            <dt>GPS</dt><dd>{r.latitud != null ? `${r.latitud}, ${r.longitud}` : "—"}</dd>
          </dl>
          <p style={{ marginTop: 10 }}><Link href={`/rondines/${r.id}`} className="qbtn2">▤ Ver registro →</Link></p>
        </>
      )}
      editar={[
        { campo: "punto_id", label: "Punto de control", tipo: "custom", persistCampos: ["punto_id"], render: (b, setB) => <SelectRelacionEdit borrador={b} setBorrador={setB} campo="punto_id" label="Punto de control" tabla="puntos_control" cols="id, nombre, codigo" orden="nombre" etiqueta={(o) => `${o.nombre}${o.codigo ? ` (${o.codigo})` : ""}`} /> },
        { campo: "personal_id", label: "Guardia", tipo: "custom", persistCampos: ["personal_id"], render: (b, setB) => <SelectRelacionEdit borrador={b} setBorrador={setB} campo="personal_id" label="Guardia" tabla="personal" cols="id, persona:personas(nombre, apellido_paterno, apellido_materno)" orden="creado_en" placeholder="— Sin guardia —" etiqueta={(o) => (o.persona ? `${o.persona.nombre ?? ""} ${o.persona.apellido_paterno ?? ""} ${o.persona.apellido_materno ?? ""}`.trim() : o.id) || o.id} /> },
        { campo: "novedad", label: "Novedad", tipo: "textarea" },
      ]}
      nuevo={(onCreado) => <NuevoRondin onCreado={onCreado} />}
    />
  );
}
