"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import ListaMaestra from "@/app/components/ListaMaestra";
import { SelectPersonal, AsignarPersonalEdit } from "@/app/components/Pickers";
import { subirFotoArchivo } from "@/lib/fotos";

const ESTADOS_EQUIPO = ["operativo", "asignado", "en_reparacion", "baja"];

function asignadoA(p: any) {
  if (!p) return "—";
  const nom = p.persona ? `${p.persona.nombre ?? ""} ${p.persona.apellido_paterno ?? ""}`.trim() : "";
  const emp = `${p.rango ?? ""}${p.numero_placa ? ` #${p.numero_placa}` : ""}`.trim();
  return [nom, emp].filter(Boolean).join(" — ") || "—";
}

export interface InventarioConfig {
  tabla: string;                 // armamento | comunicacion | bodycams | otros
  modulo: string;
  titulo: string;
  subtitulo: string;
  // Categoría de cat_opciones que alimenta el selector "tipo" (administrable en
  // Administración → Catálogos). `tipos` queda como respaldo si el catálogo está
  // vacío o no carga.
  categoria?: string;
  tipos: { v: string; label: string }[];
  placeholderBuscar?: string;
}

function NuevoItem({ cfg, onCreado }: { cfg: InventarioConfig; onCreado: () => void }) {
  // Opciones del selector "tipo": del catálogo cat_opciones si hay `categoria`,
  // con respaldo a las opciones fijas de `cfg.tipos`.
  const [opciones, setOpciones] = useState<{ v: string; label: string }[]>(cfg.tipos);
  const [tipo, setTipo] = useState(cfg.tipos[0]?.v ?? "");

  useEffect(() => {
    if (!cfg.categoria) return;
    supabase
      .from("cat_opciones")
      .select("valor")
      .eq("categoria", cfg.categoria)
      .eq("activo", true)
      .order("orden")
      .then(({ data }) => {
        const ops = ((data as any[]) ?? []).map((o) => ({ v: o.valor, label: o.valor }));
        if (ops.length) {
          setOpciones(ops);
          setTipo((t) => t || ops[0].v);
        }
      });
  }, [cfg.categoria]);
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [serie, setSerie] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [asignadoId, setAsignadoId] = useState("");
  const [foto, setFoto] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!tipo) { setError("Elige el tipo."); return; }
    if (!marca.trim() || !modelo.trim() || !serie.trim()) {
      setError("Completa marca, modelo y número de serie (la foto y la asignación son opcionales)."); return;
    }
    setCreando(true);
    const { data, error } = await supabase.from(cfg.tabla).insert({
      tipo: tipo || null,
      marca: marca || null,
      modelo: modelo || null,
      numero_serie: serie || null,
      descripcion: descripcion || null,
      asignado_personal_id: asignadoId || null,
      estado_equipo: asignadoId ? "asignado" : "operativo",
      fecha_alta: new Date().toISOString().slice(0, 10),
    }).select("id").single();
    if (error) { setError(error.message); setCreando(false); return; }
    if (foto && data) {
      const ruta = await subirFotoArchivo(cfg.tabla, data.id, foto);
      if (ruta) await supabase.from(cfg.tabla).update({ fotografias: [ruta] }).eq("id", data.id);
    }
    setCreando(false);
    onCreado();
  }

  return (
    <form onSubmit={crear}>
      <div className="form-fila">
        <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
          {opciones.map((t) => <option key={t.v} value={t.v}>{t.label}</option>)}
        </select>
        <input placeholder="Marca *" value={marca} onChange={(e) => setMarca(e.target.value)} />
        <input placeholder="Modelo *" value={modelo} onChange={(e) => setModelo(e.target.value)} />
        <input placeholder="Número de serie *" value={serie} onChange={(e) => setSerie(e.target.value)} />
      </div>
      <div className="form-fila">
        <input placeholder="Descripción" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} style={{ flex: 1 }} />
        <SelectPersonal value={asignadoId} onChange={setAsignadoId} placeholder="— Asignar a (opcional) —" />
        <label className="dash-sub" style={{ display: "flex", flexDirection: "column" }}>Fotografía
          <input type="file" accept="image/*" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} />
        </label>
      </div>
      <div className="form-fila">
        <button type="submit" disabled={creando}>{creando ? "Registrando…" : "Registrar"}</button>
      </div>
      {error && <p style={{ color: "#b00020" }}>{error}</p>}
    </form>
  );
}

// Módulo genérico de inventario para las tablas uniformes de equipo
// (armamento, comunicación, bodycams, otros). Comparten esquema; sólo cambian
// el título y las opciones de "tipo".
export default function InventarioEquipo({ cfg }: { cfg: InventarioConfig }) {
  return (
    <ListaMaestra
      titulo={cfg.titulo}
      subtitulo={cfg.subtitulo}
      sinEncabezado
      tabla={cfg.tabla}
      modulo={cfg.modulo}
      orderBy="creado_en"
      select="id, folio, tipo, marca, modelo, numero_serie, descripcion, estado_equipo, asignado_personal_id, estatus, creado_en, personal:personal(numero_placa, rango, persona:personas(nombre, apellido_paterno))"
      placeholderBuscar={cfg.placeholderBuscar ?? "Buscar folio, tipo, marca, serie…"}
      columnas={[
        { header: "Folio", campo: "folio", celda: (r) => <span className="sc-folio">{r.folio ?? "s/folio"}</span> },
        { header: "Tipo", campo: "tipo", celda: (r) => r.tipo ?? "—" },
        { header: "Marca / Modelo", campo: "marca", celda: (r) => `${r.marca ?? ""} ${r.modelo ?? ""}`.trim() || "—" },
        { header: "Serie", campo: "numero_serie", celda: (r) => r.numero_serie ?? "—" },
        { header: "Asignado a", celda: (r) => asignadoA(r.personal) },
        { header: "Estado", campo: "estado_equipo", celda: (r) => r.estado_equipo },
        { header: "Estatus", campo: "estatus", celda: (r) => <span className={r.estatus === "activo" ? "badge-activo" : "badge-cancelado"}>{r.estatus}</span> },
      ]}
      textoBusqueda={(r) => `${r.folio ?? ""} ${r.tipo ?? ""} ${r.marca ?? ""} ${r.modelo ?? ""} ${r.numero_serie ?? ""} ${r.descripcion ?? ""}`}
      detalleHref={(r) => `/${cfg.tabla}/${r.id}`}
      filtros={[
        { k: "todos", label: "Todos" },
        { k: "operativo", label: "Operativos", test: (r) => r.estado_equipo === "operativo" },
        { k: "asignado", label: "Asignados", test: (r) => r.estado_equipo === "asignado" },
      ]}
      quickView={(r) => (
        <>
          <div className="sc-folio" style={{ fontSize: 16 }}>{r.folio ?? "s/folio"}</div>
          <h3 style={{ margin: "6px 0 8px" }}>{`${r.tipo ?? ""} ${r.marca ?? ""} ${r.modelo ?? ""}`.trim()}</h3>
          <dl className="sc-kv">
            <dt>Serie</dt><dd>{r.numero_serie ?? "—"}</dd>
            <dt>Descripción</dt><dd>{r.descripcion ?? "—"}</dd>
            <dt>Asignado</dt><dd>{asignadoA(r.personal)}</dd>
            <dt>Estado</dt><dd>{r.estado_equipo}</dd>
          </dl>
        </>
      )}
      editar={[
        { campo: "tipo", label: "Tipo" },
        { campo: "marca", label: "Marca" },
        { campo: "modelo", label: "Modelo" },
        { campo: "numero_serie", label: "Número de serie" },
        { campo: "descripcion", label: "Descripción", tipo: "textarea" },
        { campo: "estado_equipo", label: "Estado del equipo", tipo: "select", opciones: ESTADOS_EQUIPO },
        { campo: "asignado_personal_id", label: "Asignado a", tipo: "custom", persistCampos: ["asignado_personal_id", "estado_equipo"], render: (b, setB) => <AsignarPersonalEdit borrador={b} setBorrador={setB} /> },
      ]}
      nuevo={(onCreado) => <NuevoItem cfg={cfg} onCreado={onCreado} />}
    />
  );
}
