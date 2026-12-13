"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import ListaMaestra from "@/app/components/ListaMaestra";

// Directorio de autoridades / servicios de emergencia (Protección Civil, Bomberos,
// Ambulancias, Policía…). Contactables desde el detalle de incidente. Ver mig. 0068.
const TIPOS = ["Protección Civil", "Bomberos", "Ambulancia / Cruz Roja", "Policía", "Tránsito", "Guardia Nacional", "Hospital", "CFE / Servicios", "Otro"];

type Sitio = { id: string; nombre: string };

function NuevaAutoridad({ onCreado, sitios }: { onCreado: () => void; sitios: Sitio[] }) {
  const [f, setF] = useState({ tipo: "Protección Civil", nombre: "", telefono: "", telefono_alt: "", contacto: "", correo: "", zona: "", direccion: "", notas: "", sitio_id: "" });
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));

  async function crear(e: React.FormEvent) {
    e.preventDefault(); setError(null);
    if (!f.nombre.trim()) { setError("El nombre es obligatorio."); return; }
    setCreando(true);
    const { error } = await supabase.from("directorio_autoridades").insert({
      tipo: f.tipo, nombre: f.nombre.trim(), telefono: f.telefono.trim() || null, telefono_alt: f.telefono_alt.trim() || null,
      contacto: f.contacto.trim() || null, correo: f.correo.trim() || null, zona: f.zona.trim() || null,
      direccion: f.direccion.trim() || null, notas: f.notas.trim() || null, sitio_id: f.sitio_id || null,
    });
    setCreando(false);
    if (error) { setError(error.message); return; }
    setF({ tipo: "Protección Civil", nombre: "", telefono: "", telefono_alt: "", contacto: "", correo: "", zona: "", direccion: "", notas: "", sitio_id: "" });
    onCreado();
  }

  return (
    <form onSubmit={crear}>
      <div className="form-fila">
        <label className="dash-sub" style={{ display: "flex", flexDirection: "column" }}>Tipo
          <select value={f.tipo} onChange={(e) => set("tipo", e.target.value)}>{TIPOS.map((t) => <option key={t}>{t}</option>)}</select>
        </label>
        <input placeholder="Nombre (ej. Bomberos — Estación 4)" value={f.nombre} onChange={(e) => set("nombre", e.target.value)} style={{ flex: 2 }} />
        <input placeholder="Zona / cobertura" value={f.zona} onChange={(e) => set("zona", e.target.value)} style={{ flex: 1 }} />
      </div>
      <div className="form-fila">
        <input placeholder="Teléfono" value={f.telefono} onChange={(e) => set("telefono", e.target.value)} />
        <input placeholder="Teléfono alterno" value={f.telefono_alt} onChange={(e) => set("telefono_alt", e.target.value)} />
        <input placeholder="Persona de contacto" value={f.contacto} onChange={(e) => set("contacto", e.target.value)} />
        <input placeholder="Correo" value={f.correo} onChange={(e) => set("correo", e.target.value)} />
      </div>
      <div className="form-fila">
        <input placeholder="Dirección" value={f.direccion} onChange={(e) => set("direccion", e.target.value)} style={{ flex: 2 }} />
        <input placeholder="Notas" value={f.notas} onChange={(e) => set("notas", e.target.value)} style={{ flex: 2 }} />
      </div>
      <div className="form-fila" style={{ alignItems: "center" }}>
        <label className="dash-sub" style={{ display: "flex", flexDirection: "column" }}>Sitio
          <select value={f.sitio_id} onChange={(e) => set("sitio_id", e.target.value)} style={{ minWidth: "26ch" }}>
            <option value="">— General (todos los sitios) —</option>
            {sitios.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
          </select>
        </label>
        <button type="submit" disabled={creando}>{creando ? "Creando…" : "Agregar"}</button>
      </div>
      <p className="dash-sub" style={{ fontSize: 12 }}>Déjalo en <b>General</b> si la autoridad aplica a todos los sitios. Si lo ligas a un sitio, solo la verán los usuarios de ese sitio/cliente.</p>
      {error && <p style={{ color: "#b00020" }}>{error}</p>}
    </form>
  );
}

export default function DirectorioPage() {
  const [sitios, setSitios] = useState<Sitio[]>([]);
  useEffect(() => {
    supabase.from("sitios").select("id, nombre").eq("estatus", "activo").order("nombre")
      .then(({ data }) => setSitios((data as any[]) ?? []));
  }, []);

  return (
    <ListaMaestra
      titulo="Directorio de autoridades"
      subtitulo="Servicios de emergencia contactables (Protección Civil, Bomberos, ambulancias, policía…) para despachar desde un incidente."
      tabla="directorio_autoridades"
      modulo="directorio_autoridades"
      orderBy="tipo"
      select="id, folio, tipo, nombre, telefono, telefono_alt, contacto, correo, zona, direccion, notas, sitio_id, estatus, creado_en, sitio:sitios(nombre)"
      placeholderBuscar="Buscar autoridad, tipo, zona, teléfono…"
      columnas={[
        { header: "Folio", celda: (r) => r.folio ?? "—" },
        { header: "Tipo", celda: (r) => r.tipo ?? "—" },
        { header: "Nombre", celda: (r) => r.nombre },
        { header: "Teléfono", celda: (r) => r.telefono ?? "—" },
        { header: "Sitio", celda: (r) => r.sitio?.nombre ?? <span className="dash-sub">General</span> },
        { header: "Estatus", celda: (r) => <span className={r.estatus === "activo" ? "badge-activo" : "badge-cancelado"}>{r.estatus}</span> },
      ]}
      textoBusqueda={(r) => `${r.nombre} ${r.tipo ?? ""} ${r.zona ?? ""} ${r.telefono ?? ""} ${r.folio ?? ""} ${r.sitio?.nombre ?? ""}`}
      filtros={[{ k: "todos", label: "Todas" }, ...TIPOS.map((t) => ({ k: t, label: t, test: (r: any) => r.tipo === t }))]}
      filtrosAvanzados={[
        { campo: "sitio.nombre", label: "Sitio", tipo: "select", opciones: sitios.map((s) => s.nombre) },
      ]}
      quickView={(r) => (
        <>
          <h3 style={{ margin: "0 0 8px" }}>{r.nombre}</h3>
          <dl className="sc-kv">
            <dt>Tipo</dt><dd>{r.tipo ?? "—"}</dd>
            <dt>Sitio</dt><dd>{r.sitio?.nombre ?? "General (todos)"}</dd>
            <dt>Zona</dt><dd>{r.zona ?? "—"}</dd>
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
        { campo: "zona", label: "Zona / cobertura" },
        { campo: "direccion", label: "Dirección" },
        { campo: "notas", label: "Notas" },
        {
          campo: "sitio_id", label: "Sitio", tipo: "custom", persistCampos: ["sitio_id"],
          render: (b, setB) => (
            <label className="sc-edit-l"><span>Sitio</span>
              <select value={b?.sitio_id ?? ""} onChange={(e) => setB((d: any) => ({ ...d, sitio_id: e.target.value || null }))}>
                <option value="">— General (todos los sitios) —</option>
                {sitios.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
              </select>
            </label>
          ),
        },
      ]}
      nuevo={(onCreado) => <NuevaAutoridad onCreado={onCreado} sitios={sitios} />}
    />
  );
}
