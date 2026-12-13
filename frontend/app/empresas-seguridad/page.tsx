"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import ListaMaestra from "@/app/components/ListaMaestra";

// Alta de una empresa de seguridad externa (catálogo). Los guardias externos
// pertenecen a una de estas; se asignan a sitios en el detalle de la empresa.
function NuevaEmpresa({ onCreado }: { onCreado: () => void }) {
  const [f, setF] = useState({ razon_social: "", rfc: "", registro_autoridad: "", contacto_nombre: "", contacto_tel: "", contacto_correo: "", domicilio: "" });
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!f.razon_social.trim()) { setError("La razón social es obligatoria."); return; }
    setCreando(true);
    const { error: e1 } = await supabase.from("empresas_seguridad").insert({
      razon_social: f.razon_social.trim(),
      rfc: f.rfc.trim() || null,
      registro_autoridad: f.registro_autoridad.trim() || null,
      contacto_nombre: f.contacto_nombre.trim() || null,
      contacto_tel: f.contacto_tel.trim() || null,
      contacto_correo: f.contacto_correo.trim() || null,
      domicilio: f.domicilio.trim() || null,
    });
    setCreando(false);
    if (e1) { setError(e1.message); return; }
    onCreado();
  }

  return (
    <form onSubmit={crear}>
      <p className="dash-sub">Empresa de seguridad externa. Después de crearla, abre su ficha para asignarle los sitios que cubre.</p>
      <div className="form-fila">
        <input placeholder="Razón social *" value={f.razon_social} onChange={(e) => set("razon_social", e.target.value)} required style={{ minWidth: "28ch" }} />
        <input placeholder="RFC" value={f.rfc} onChange={(e) => set("rfc", e.target.value)} />
        <input placeholder="Registro ante autoridad" value={f.registro_autoridad} onChange={(e) => set("registro_autoridad", e.target.value)} />
      </div>
      <div className="form-fila">
        <input placeholder="Contacto (nombre)" value={f.contacto_nombre} onChange={(e) => set("contacto_nombre", e.target.value)} />
        <input placeholder="Teléfono" value={f.contacto_tel} onChange={(e) => set("contacto_tel", e.target.value.replace(/\D/g, "").slice(0, 10))} inputMode="numeric" maxLength={10} style={{ width: "16ch" }} />
        <input placeholder="Correo" value={f.contacto_correo} onChange={(e) => set("contacto_correo", e.target.value)} type="email" />
      </div>
      <div className="form-fila">
        <input placeholder="Domicilio" value={f.domicilio} onChange={(e) => set("domicilio", e.target.value)} style={{ minWidth: "40ch" }} />
        <button type="submit" disabled={creando}>{creando ? "Creando…" : "Agregar empresa"}</button>
      </div>
      {error && <p style={{ color: "#b00020" }}>{error}</p>}
    </form>
  );
}

export default function EmpresasSeguridadPage() {
  return (
    <ListaMaestra
      titulo="Empresas de seguridad (externas)"
      subtitulo="Catálogo de empresas externas. Sus guardias se asignan a sitios y entran al rol de turnos de esos sitios."
      tabla="empresas_seguridad"
      modulo="empresas_seguridad"
      select="id, folio, razon_social, rfc, registro_autoridad, contacto_nombre, contacto_tel, contacto_correo, domicilio, estatus, creado_en"
      placeholderBuscar="Buscar razón social, RFC, contacto…"
      columnas={[
        { header: "Folio", celda: (r) => r.folio ?? "—" },
        { header: "Razón social", celda: (r) => r.razon_social },
        { header: "RFC", celda: (r) => r.rfc ?? "—" },
        { header: "Registro", celda: (r) => r.registro_autoridad ?? "—" },
        { header: "Contacto", celda: (r) => r.contacto_nombre ?? "—" },
        { header: "Estatus", celda: (r) => <span className={r.estatus === "activo" ? "badge-activo" : "badge-cancelado"}>{r.estatus}</span> },
      ]}
      textoBusqueda={(r) => `${r.folio ?? ""} ${r.razon_social ?? ""} ${r.rfc ?? ""} ${r.contacto_nombre ?? ""}`}
      detalleHref={(r) => `/empresas-seguridad/${r.id}`}
      quickView={(r) => (
        <>
          <h3 style={{ margin: "0 0 8px" }}>{r.razon_social}</h3>
          <dl className="sc-kv">
            <dt>Folio</dt><dd>{r.folio ?? "—"}</dd>
            <dt>RFC</dt><dd>{r.rfc ?? "—"}</dd>
            <dt>Registro autoridad</dt><dd>{r.registro_autoridad ?? "—"}</dd>
            <dt>Contacto</dt><dd>{r.contacto_nombre ?? "—"}</dd>
            <dt>Teléfono</dt><dd>{r.contacto_tel ?? "—"}</dd>
            <dt>Correo</dt><dd>{r.contacto_correo ?? "—"}</dd>
            <dt>Domicilio</dt><dd>{r.domicilio ?? "—"}</dd>
          </dl>
          <p style={{ marginTop: 10 }}><Link href={`/empresas-seguridad/${r.id}`} className="qbtn2">🏢 Abrir ficha / asignar sitios →</Link></p>
        </>
      )}
      editar={[
        { campo: "razon_social", label: "Razón social" },
        { campo: "rfc", label: "RFC" },
        { campo: "registro_autoridad", label: "Registro ante autoridad" },
        { campo: "contacto_nombre", label: "Contacto (nombre)" },
        { campo: "contacto_tel", label: "Teléfono" },
        { campo: "contacto_correo", label: "Correo" },
        { campo: "domicilio", label: "Domicilio" },
      ]}
      nuevo={(onCreado) => <NuevaEmpresa onCreado={onCreado} />}
    />
  );
}
