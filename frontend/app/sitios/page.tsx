"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import ListaMaestra from "@/app/components/ListaMaestra";
import { CatalogoSelect } from "@/app/components/CatalogoSelect";
import DireccionGeocode from "@/app/components/DireccionGeocode";
import MapaUbicacion from "@/app/components/MapaUbicacion";
import MapaPicker from "@/app/components/MapaPicker";
import { SelectRelacionEdit } from "@/app/components/Pickers";
import { getConfig } from "@/lib/config";
import { urlReverse } from "@/lib/geo";

const TIPOS = [
  "Corporativo / oficinas", "Residencial", "Industrial / planta", "Comercial / retail",
  "Bodega / almacén", "Escolar", "Hospitalario", "Evento",
];

// Sitio (puesto de servicio) = lugar donde se presta la seguridad; pertenece a un
// cliente. Aquí se asignan guardias y turnos (módulos siguientes).
function NuevoSitio({ onCreado }: { onCreado: () => void }) {
  const [clientes, setClientes] = useState<{ id: string; razon_social: string }[]>([]);
  const [f, setF] = useState({ cliente_id: "", nombre: "", tipo: "", estado: "", ciudad: "", direccion: "", lat: "", lng: "", num_guardias: "", horario: "" });
  const [jur, setJur] = useState(""); const [paisJur, setPaisJur] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  // Al hacer clic / arrastrar el marcador en el mapa: fija coordenadas y, si la
  // dirección está vacía, la rellena con el domicilio por geocodificación inversa.
  async function pickEnMapa(la: number, lo: number) {
    setF((p) => ({ ...p, lat: String(la), lng: String(lo) }));
    try {
      const r = await fetch(urlReverse(la, lo));
      const j = await r.json();
      const dir = j?.display_name as string | undefined;
      if (dir) setF((p) => ({ ...p, direccion: p.direccion?.trim() ? p.direccion : dir }));
    } catch { /* sin reverse: quedan solo las coordenadas */ }
  }

  useEffect(() => {
    supabase.from("clientes").select("id, razon_social").eq("estatus", "activo").order("razon_social")
      .then(({ data }) => setClientes((data as any[]) ?? []));
    getConfig().then((c) => { if (c) { setJur(c.jurisdiccion ?? ""); setPaisJur(c.jurisdiccion_pais ?? ""); } });
  }, []);

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!f.cliente_id) { setError("Elige el cliente."); return; }
    if (!f.nombre.trim()) { setError("El nombre del sitio es obligatorio."); return; }
    setCreando(true);
    const { error } = await supabase.from("sitios").insert({
      cliente_id: f.cliente_id,
      nombre: f.nombre.trim(),
      tipo: f.tipo || null,
      estado: f.estado.trim() || null,
      ciudad: f.ciudad.trim() || null,
      direccion: f.direccion || null,
      latitud: f.lat ? Number(f.lat) : null,
      longitud: f.lng ? Number(f.lng) : null,
      num_guardias: f.num_guardias ? Number(f.num_guardias) : null,
      horario: f.horario || null,
    });
    setCreando(false);
    if (error) { setError(error.message); return; }
    onCreado();
  }

  return (
    <form onSubmit={crear}>
      <div className="form-fila">
        <select value={f.cliente_id} onChange={(e) => set("cliente_id", e.target.value)} required style={{ flex: 2 }}>
          <option value="">— Cliente —</option>
          {clientes.map((c) => <option key={c.id} value={c.id}>{c.razon_social}</option>)}
        </select>
        <input placeholder="Nombre del sitio" value={f.nombre} onChange={(e) => set("nombre", e.target.value)} required />
        <CatalogoSelect categoria="tipo_sitio" value={f.tipo} onChange={(v) => set("tipo", v)} placeholder="— Tipo —" />
      </div>
      <div className="form-fila">
        <input placeholder="Estado / entidad" value={f.estado} onChange={(e) => set("estado", e.target.value)} />
        <input placeholder="Ciudad / municipio" value={f.ciudad} onChange={(e) => set("ciudad", e.target.value)} />
      </div>
      <label className="dash-sub" style={{ display: "block", marginTop: 6 }}>Ubicación del sitio — escribe la dirección y búscala, <b>o</b> haz clic / arrastra el marcador en el mapa para tomar el punto (la dirección se completa sola):</label>
      <DireccionGeocode direccion={f.direccion} lat={f.lat} lng={f.lng}
        onDireccion={(v) => set("direccion", v)} onCoords={(la, lo) => setF((p) => ({ ...p, lat: la, lng: lo }))}
        jurisdiccion={jur} pais={paisJur} size={80} placeholder="Ubicación o dirección del sitio" />
      <MapaPicker lat={f.lat ? Number(f.lat) : null} lng={f.lng ? Number(f.lng) : null} onPick={pickEnMapa}
        centro={f.lat ? { lat: Number(f.lat), lng: Number(f.lng) } : null} className="mapbox" />
      <div className="form-fila" style={{ marginTop: 6 }}>
        <input placeholder="No. de guardias" type="number" min={0} value={f.num_guardias} onChange={(e) => set("num_guardias", e.target.value)} />
        <input placeholder="Horario (ej. 24/7)" value={f.horario} onChange={(e) => set("horario", e.target.value)} />
        <button type="submit" disabled={creando}>{creando ? "Creando…" : "Agregar sitio"}</button>
      </div>
      {clientes.length === 0 && <p className="dash-sub">Primero registra un cliente en el módulo Clientes.</p>}
      {error && <p style={{ color: "#b00020" }}>{error}</p>}
    </form>
  );
}

export default function SitiosPage() {
  return (
    <ListaMaestra
      titulo="Sitios"
      subtitulo="Puestos de servicio (por cliente); ahí se asignan guardias y turnos"
      sinEncabezado
      tabla="sitios"
      modulo="sitios"
      select="id, folio, cliente_id, nombre, tipo, estado, ciudad, direccion, referencia, latitud, longitud, radio_geofence_m, num_guardias, horario, estatus, creado_en, cliente:clientes(razon_social)"
      placeholderBuscar="Buscar sitio, cliente, dirección, ciudad…"
      columnas={[
        { header: "Folio", celda: (r) => r.folio ?? "—" },
        { header: "Cliente", celda: (r) => r.cliente?.razon_social ?? "—" },
        { header: "Sitio", celda: (r) => r.nombre },
        { header: "Tipo", celda: (r) => r.tipo ?? "—" },
        { header: "Ciudad / Estado", celda: (r) => [r.ciudad, r.estado].filter(Boolean).join(", ") || "—" },
        { header: "Guardias", celda: (r) => (r.num_guardias ?? "—") },
        { header: "Estatus", celda: (r) => <span className={r.estatus === "activo" ? "badge-activo" : "badge-cancelado"}>{r.estatus}</span> },
      ]}
      textoBusqueda={(r) => `${r.folio ?? ""} ${r.nombre} ${r.cliente?.razon_social ?? ""} ${r.direccion ?? ""} ${r.ciudad ?? ""} ${r.estado ?? ""}`}
      detalleHref={(r) => `/clientes/${r.cliente_id}`}
      agruparPor={(r) => r.cliente?.razon_social ?? "Sin cliente"}
      quickView={(r) => (
        <>
          <h3 style={{ margin: "0 0 8px" }}>{r.nombre}</h3>
          <dl className="sc-kv">
            <dt>Folio</dt><dd>{r.folio ?? "—"}</dd>
            <dt>Cliente</dt><dd>{r.cliente?.razon_social ?? "—"}</dd>
            <dt>Tipo</dt><dd>{r.tipo ?? "—"}</dd>
            <dt>Estado</dt><dd>{r.estado ?? "—"}</dd>
            <dt>Ciudad</dt><dd>{r.ciudad ?? "—"}</dd>
            <dt>Dirección</dt><dd>{r.direccion ?? "—"}</dd>
            <dt>Referencia</dt><dd>{r.referencia ?? "—"}</dd>
            <dt>Latitud</dt><dd>{r.latitud ?? "—"}</dd>
            <dt>Longitud</dt><dd>{r.longitud ?? "—"}</dd>
            <dt>Radio geocerca</dt><dd>{r.radio_geofence_m != null ? `${r.radio_geofence_m} m` : "—"}</dd>
            <dt>Guardias requeridos</dt><dd>{r.num_guardias ?? "—"}</dd>
            <dt>Horario</dt><dd>{r.horario ?? "—"}</dd>
            <dt>Estatus</dt><dd>{r.estatus ?? "—"}</dd>
            <dt>Registrado</dt><dd>{r.creado_en ? new Date(r.creado_en).toLocaleString() : "—"}</dd>
          </dl>
          {r.latitud != null && r.longitud != null
            ? <div style={{ marginTop: 12 }}><MapaUbicacion latitud={Number(r.latitud)} longitud={Number(r.longitud)} alto={190} sinEnlace /></div>
            : <p className="dash-sub" style={{ marginTop: 8 }}>Sin ubicación en el mapa.</p>}
          <p style={{ marginTop: 10 }}><Link href={`/clientes/${r.cliente_id}`} className="qbtn2">▤ Ver cliente →</Link></p>
        </>
      )}
      editar={[
        { campo: "cliente_id", label: "Cliente", tipo: "custom", persistCampos: ["cliente_id"], render: (b, setB) => <SelectRelacionEdit borrador={b} setBorrador={setB} campo="cliente_id" label="Cliente" tabla="clientes" cols="id, razon_social" orden="razon_social" etiqueta={(o) => o.razon_social} placeholder="— Cliente —" /> },
        { campo: "nombre", label: "Nombre del sitio" },
        { campo: "tipo", label: "Tipo", tipo: "select", opciones: TIPOS },
        { campo: "estado", label: "Estado / entidad" },
        { campo: "ciudad", label: "Ciudad / municipio" },
        { campo: "direccion", label: "Dirección" },
        { campo: "referencia", label: "Referencia" },
        { campo: "latitud", label: "Latitud", tipo: "number" },
        { campo: "longitud", label: "Longitud", tipo: "number" },
        { campo: "num_guardias", label: "No. de guardias", tipo: "number" },
        { campo: "horario", label: "Horario" },
        { campo: "notas", label: "Notas", tipo: "textarea" },
      ]}
      nuevo={(onCreado) => <NuevoSitio onCreado={onCreado} />}
    />
  );
}
