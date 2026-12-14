"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import ListaMaestra from "@/app/components/ListaMaestra";

// Alta de una empresa de seguridad externa (catálogo). Los guardias externos
// pertenecen a una de estas; se asignan a sitios en el detalle de la empresa.
function NuevaEmpresa({ onCreado }: { onCreado: () => void }) {
  const [f, setF] = useState({
    razon_social: "", rfc: "", registro_autoridad: "", contacto_nombre: "", contacto_tel: "", contacto_correo: "", domicilio: "",
    permiso_estatal: "", permiso_estatal_vigencia: "", permiso_federal: "", permiso_federal_vigencia: "",
    licencia_colectiva: "", licencia_colectiva_vigencia: "",
  });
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
      permiso_estatal: f.permiso_estatal.trim() || null,
      permiso_estatal_vigencia: f.permiso_estatal_vigencia || null,
      permiso_federal: f.permiso_federal.trim() || null,
      permiso_federal_vigencia: f.permiso_federal_vigencia || null,
      licencia_colectiva: f.licencia_colectiva.trim() || null,
      licencia_colectiva_vigencia: f.licencia_colectiva_vigencia || null,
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
      </div>
      <p className="dash-sub" style={{ margin: "10px 0 2px", fontWeight: 700 }}>Permisos y licencia (opcional)</p>
      <div className="form-fila">
        <label className="dash-sub" style={{ display: "flex", flexDirection: "column", fontSize: 12 }}>Nº permiso de operación estatal
          <input value={f.permiso_estatal} onChange={(e) => set("permiso_estatal", e.target.value)} style={{ width: "24ch" }} />
        </label>
        <label className="dash-sub" style={{ display: "flex", flexDirection: "column", fontSize: 12 }}>Vigencia estatal
          <input type="date" value={f.permiso_estatal_vigencia} onChange={(e) => set("permiso_estatal_vigencia", e.target.value)} style={{ width: "18ch" }} />
        </label>
      </div>
      <div className="form-fila">
        <label className="dash-sub" style={{ display: "flex", flexDirection: "column", fontSize: 12 }}>Nº permiso de operación federal
          <input value={f.permiso_federal} onChange={(e) => set("permiso_federal", e.target.value)} style={{ width: "24ch" }} />
        </label>
        <label className="dash-sub" style={{ display: "flex", flexDirection: "column", fontSize: 12 }}>Vigencia federal
          <input type="date" value={f.permiso_federal_vigencia} onChange={(e) => set("permiso_federal_vigencia", e.target.value)} style={{ width: "18ch" }} />
        </label>
      </div>
      <div className="form-fila" style={{ alignItems: "flex-end" }}>
        <label className="dash-sub" style={{ display: "flex", flexDirection: "column", fontSize: 12 }}>Nº Licencia Particular Colectiva
          <input value={f.licencia_colectiva} onChange={(e) => set("licencia_colectiva", e.target.value)} style={{ width: "24ch" }} />
        </label>
        <label className="dash-sub" style={{ display: "flex", flexDirection: "column", fontSize: 12 }}>Vigencia licencia
          <input type="date" value={f.licencia_colectiva_vigencia} onChange={(e) => set("licencia_colectiva_vigencia", e.target.value)} style={{ width: "18ch" }} />
        </label>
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
      sinEncabezado
      select="id, folio, razon_social, rfc, registro_autoridad, contacto_nombre, contacto_tel, contacto_correo, domicilio, permiso_estatal, permiso_estatal_vigencia, permiso_federal, permiso_federal_vigencia, licencia_colectiva, licencia_colectiva_vigencia, estatus, creado_en"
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
            <dt>Permiso estatal</dt><dd>{r.permiso_estatal ?? "—"}{r.permiso_estatal_vigencia ? ` · vig. ${r.permiso_estatal_vigencia}` : ""}</dd>
            <dt>Permiso federal</dt><dd>{r.permiso_federal ?? "—"}{r.permiso_federal_vigencia ? ` · vig. ${r.permiso_federal_vigencia}` : ""}</dd>
            <dt>Lic. Part. Colectiva</dt><dd>{r.licencia_colectiva ?? "—"}{r.licencia_colectiva_vigencia ? ` · vig. ${r.licencia_colectiva_vigencia}` : ""}</dd>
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
        { campo: "permiso_estatal", label: "Nº permiso estatal" },
        { campo: "permiso_estatal_vigencia", label: "Vigencia permiso estatal", tipo: "date" },
        { campo: "permiso_federal", label: "Nº permiso federal" },
        { campo: "permiso_federal_vigencia", label: "Vigencia permiso federal", tipo: "date" },
        { campo: "licencia_colectiva", label: "Nº Licencia Particular Colectiva" },
        { campo: "licencia_colectiva_vigencia", label: "Vigencia licencia", tipo: "date" },
      ]}
      nuevo={(onCreado) => <NuevaEmpresa onCreado={onCreado} />}
    />
  );
}
