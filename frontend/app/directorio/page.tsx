"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import ListaMaestra from "@/app/components/ListaMaestra";

// Directorio de autoridades / servicios de emergencia (Protección Civil, Bomberos,
// Ambulancias, Policía…). Contactables desde el detalle de incidente. Ver mig. 0068.
const TIPOS = ["Protección Civil", "Bomberos", "Ambulancia / Cruz Roja", "Policía", "Tránsito", "Guardia Nacional", "Hospital", "CFE / Servicios", "Otro"];

type Sitio = { id: string; nombre: string; estado: string | null; ciudad: string | null };

function NuevaAutoridad({ onCreado, estados, ciudades }: { onCreado: () => void; estados: string[]; ciudades: string[] }) {
  const [f, setF] = useState({ tipo: "Protección Civil", nombre: "", telefono: "", telefono_alt: "", contacto: "", correo: "", estado: "", ciudad: "", direccion: "", notas: "" });
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  async function crear(e: React.FormEvent) {
    e.preventDefault(); setError(null);
    if (!f.nombre.trim()) { setError("El nombre es obligatorio."); return; }
    setCreando(true);
    const { error } = await supabase.from("directorio_autoridades").insert({
      tipo: f.tipo, nombre: f.nombre.trim(), telefono: f.telefono.trim() || null, telefono_alt: f.telefono_alt.trim() || null,
      contacto: f.contacto.trim() || null, correo: f.correo.trim() || null,
      estado: f.estado.trim() || null, ciudad: f.ciudad.trim() || null,
      direccion: f.direccion.trim() || null, notas: f.notas.trim() || null,
    });
    setCreando(false);
    if (error) { setError(error.message); return; }
    setF({ tipo: "Protección Civil", nombre: "", telefono: "", telefono_alt: "", contacto: "", correo: "", estado: "", ciudad: "", direccion: "", notas: "" });
    onCreado();
  }

  return (
    <form onSubmit={crear}>
      <datalist id="dir-estados">{estados.map((e) => <option key={e} value={e} />)}</datalist>
      <datalist id="dir-ciudades">{ciudades.map((c) => <option key={c} value={c} />)}</datalist>
      <div className="form-fila">
        <label className="dash-sub" style={{ display: "flex", flexDirection: "column" }}>Tipo
          <select value={f.tipo} onChange={(e) => set("tipo", e.target.value)}>{TIPOS.map((t) => <option key={t}>{t}</option>)}</select>
        </label>
        <input placeholder="Nombre (ej. Bomberos — Estación 4)" value={f.nombre} onChange={(e) => set("nombre", e.target.value)} style={{ flex: 2 }} />
      </div>
      <div className="form-fila">
        <input list="dir-estados" placeholder="Estado" value={f.estado} onChange={(e) => set("estado", e.target.value)} />
        <input list="dir-ciudades" placeholder="Ciudad" value={f.ciudad} onChange={(e) => set("ciudad", e.target.value)} />
      </div>
      <div className="form-fila">
        <input placeholder="Teléfono" value={f.telefono} onChange={(e) => set("telefono", e.target.value)} />
        <input placeholder="Teléfono alterno" value={f.telefono_alt} onChange={(e) => set("telefono_alt", e.target.value)} />
        <input placeholder="Persona de contacto" value={f.contacto} onChange={(e) => set("contacto", e.target.value)} />
        <input placeholder="Correo" value={f.correo} onChange={(e) => set("correo", e.target.value)} />
      </div>
      <div className="form-fila" style={{ alignItems: "center" }}>
        <input placeholder="Dirección" value={f.direccion} onChange={(e) => set("direccion", e.target.value)} style={{ flex: 2 }} />
        <input placeholder="Notas" value={f.notas} onChange={(e) => set("notas", e.target.value)} style={{ flex: 2 }} />
        <button type="submit" disabled={creando}>{creando ? "Creando…" : "Agregar"}</button>
      </div>
      <p className="dash-sub" style={{ fontSize: 12 }}>Déjalo sin <b>Estado</b> ni <b>Ciudad</b> si la autoridad aplica a todos los sitios. Si indicas estado y/o ciudad, solo la verán los usuarios con sitios en esa zona (por estado y/o ciudad puede haber varios sitios).</p>
      {error && <p style={{ color: "#b00020" }}>{error}</p>}
    </form>
  );
}

// Una autoridad "cubre" una zona si no contradice el estado/ciudad pedidos.
// null en la autoridad = aplica a cualquier zona; null en el filtro = sin restricción.
function cubreZona(r: any, estado: string | null, ciudad: string | null) {
  if (estado && r.estado && r.estado !== estado) return false;
  if (ciudad && r.ciudad && r.ciudad !== ciudad) return false;
  return true;
}

export default function DirectorioPage() {
  const [sitios, setSitios] = useState<Sitio[]>([]);
  const [estadoSel, setEstadoSel] = useState("");
  const [ciudadSel, setCiudadSel] = useState("");
  const [sitioSel, setSitioSel] = useState("");

  useEffect(() => {
    supabase.from("sitios").select("id, nombre, estado, ciudad").eq("estatus", "activo").order("nombre")
      .then(({ data }) => setSitios((data as any[]) ?? []));
  }, []);

  const estados = Array.from(new Set(sitios.map((s) => s.estado).filter(Boolean) as string[])).sort();
  const ciudades = Array.from(new Set(
    sitios.filter((s) => !estadoSel || s.estado === estadoSel).map((s) => s.ciudad).filter(Boolean) as string[]
  )).sort();
  const sitiosFiltrados = sitios.filter((s) =>
    (!estadoSel || s.estado === estadoSel) && (!ciudadSel || s.ciudad === ciudadSel));

  // El sitio elegido fija su estado/ciudad; si no, se usan los combos.
  const sitObj = sitioSel ? sitios.find((s) => s.id === sitioSel) : null;
  const fEstado = sitObj ? sitObj.estado : (estadoSel || null);
  const fCiudad = sitObj ? sitObj.ciudad : (ciudadSel || null);

  const combo: React.CSSProperties = { minWidth: "14ch" };
  const controles = (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
      <select style={combo} value={estadoSel} onChange={(e) => { setEstadoSel(e.target.value); setCiudadSel(""); setSitioSel(""); }}>
        <option value="">Estado — todos</option>
        {estados.map((e) => <option key={e} value={e}>{e}</option>)}
      </select>
      <select style={combo} value={ciudadSel} onChange={(e) => { setCiudadSel(e.target.value); setSitioSel(""); }}>
        <option value="">Ciudad — todas</option>
        {ciudades.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
      <select style={combo} value={sitioSel} onChange={(e) => setSitioSel(e.target.value)}>
        <option value="">Sitio — todos</option>
        {sitiosFiltrados.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
      </select>
      {(estadoSel || ciudadSel || sitioSel) && (
        <button type="button" className="qbtn2" onClick={() => { setEstadoSel(""); setCiudadSel(""); setSitioSel(""); }}>Limpiar</button>
      )}
    </div>
  );

  return (
    <ListaMaestra
      titulo="Directorio de autoridades"
      subtitulo="Servicios de emergencia contactables (Protección Civil, Bomberos, ambulancias, policía…) para despachar desde un incidente."
      tabla="directorio_autoridades"
      modulo="directorio_autoridades"
      orderBy="tipo"
      select="id, folio, tipo, nombre, telefono, telefono_alt, contacto, correo, estado, ciudad, direccion, notas, sitio_id, estatus, creado_en"
      sinEncabezado
      sinBuscador
      controles={controles}
      filtroExtra={(r) => cubreZona(r, fEstado, fCiudad)}
      columnas={[
        { header: "Folio", celda: (r) => r.folio ?? "—" },
        { header: "Tipo", celda: (r) => r.tipo ?? "—" },
        { header: "Nombre", celda: (r) => r.nombre },
        { header: "Teléfono", celda: (r) => r.telefono ?? "—" },
        { header: "Ciudad / Estado", celda: (r) => (r.ciudad || r.estado) ? `${r.ciudad ?? ""}${r.ciudad && r.estado ? ", " : ""}${r.estado ?? ""}` : <span className="dash-sub">General</span> },
        { header: "Estatus", celda: (r) => <span className={r.estatus === "activo" ? "badge-activo" : "badge-cancelado"}>{r.estatus}</span> },
      ]}
      textoBusqueda={(r) => `${r.nombre} ${r.tipo ?? ""} ${r.ciudad ?? ""} ${r.estado ?? ""} ${r.telefono ?? ""} ${r.folio ?? ""}`}
      filtros={[{ k: "todos", label: "Todas" }, ...TIPOS.map((t) => ({ k: t, label: t, test: (r: any) => r.tipo === t }))]}
      quickView={(r) => (
        <>
          <h3 style={{ margin: "0 0 8px" }}>{r.nombre}</h3>
          <dl className="sc-kv">
            <dt>Tipo</dt><dd>{r.tipo ?? "—"}</dd>
            <dt>Estado</dt><dd>{r.estado ?? "General (todos)"}</dd>
            <dt>Ciudad</dt><dd>{r.ciudad ?? "General (todas)"}</dd>
            <dt>Contacto</dt><dd>{r.contacto ?? "—"}</dd>
            <dt>Dirección</dt><dd>{r.direccion ?? "—"}</dd>
            <dt>Notas</dt><dd>{r.notas ?? "—"}</dd>
          </dl>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
            {r.telefono && <a href={`tel:${r.telefono}`} className="qbtn2 primary">📞 Llamar {r.telefono}</a>}
            {r.telefono_alt && <a href={`tel:${r.telefono_alt}`} className="qbtn2">📞 {r.telefono_alt}</a>}
            {r.correo && <a href={`mailto:${r.correo}`} className="qbtn2">✉ {r.correo}</a>}
          </div>
        </>
      )}
      editar={[
        { campo: "tipo", label: "Tipo", tipo: "select", opciones: TIPOS },
        { campo: "nombre", label: "Nombre" },
        { campo: "telefono", label: "Teléfono" },
        { campo: "telefono_alt", label: "Teléfono alterno" },
        { campo: "contacto", label: "Persona de contacto" },
        { campo: "correo", label: "Correo" },
        { campo: "estado", label: "Estado" },
        { campo: "ciudad", label: "Ciudad" },
        { campo: "direccion", label: "Dirección" },
        { campo: "notas", label: "Notas" },
      ]}
      nuevo={(onCreado) => <NuevaAutoridad onCreado={onCreado} estados={estados} ciudades={ciudades} />}
    />
  );
}
