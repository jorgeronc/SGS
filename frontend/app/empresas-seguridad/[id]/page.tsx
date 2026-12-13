"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabaseClient";
import VolverModulo from "@/app/components/VolverModulo";

// Ficha de empresa de seguridad externa: datos + sitios asignados (dónde puede
// cubrir) + guardias externos que pertenecen a la empresa.
export default function EmpresaSeguridadDetalle() {
  const { id } = useParams<{ id: string }>();
  const [emp, setEmp] = useState<any>(null);
  const [asignados, setAsignados] = useState<any[]>([]);   // empresa_sitios + sitio
  const [sitiosAll, setSitiosAll] = useState<any[]>([]);   // todos los sitios (para asignar)
  const [guardias, setGuardias] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [nuevoSitio, setNuevoSitio] = useState("");
  const [exclusivo, setExclusivo] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    if (!id) return;
    const [{ data: e1, error: er }, asg, sts, gs] = await Promise.all([
      supabase.from("empresas_seguridad").select("*").eq("id", id).maybeSingle(),
      supabase.from("empresa_sitios")
        .select("id, exclusivo, estatus, sitio:sitios(id, folio, nombre, cliente:clientes(razon_social))")
        .eq("empresa_seguridad_id", id).eq("estatus", "activo"),
      supabase.from("sitios").select("id, folio, nombre, cliente:clientes(razon_social)").eq("estatus", "activo").order("nombre"),
      supabase.from("personal")
        .select("id, numero_placa, categoria, estado_laboral, estatus, persona:personas(nombre, apellido_paterno, apellido_materno)")
        .eq("empresa_seguridad_id", id).eq("estatus", "activo"),
    ]);
    if (er) setError(er.message);
    setEmp(e1);
    setAsignados((asg.data as any[]) ?? []);
    setSitiosAll((sts.data as any[]) ?? []);
    setGuardias((gs.data as any[]) ?? []);
  }, [id]);

  useEffect(() => { cargar(); }, [cargar]);

  async function asignar() {
    if (!nuevoSitio) { setMsg("Elige un sitio."); return; }
    setGuardando(true); setMsg(null);
    // upsert: si ya existía (incl. cancelado), reactívalo con el exclusivo elegido.
    const { error: e1 } = await supabase.from("empresa_sitios")
      .upsert({ empresa_seguridad_id: id, sitio_id: nuevoSitio, exclusivo, estatus: "activo", actualizado_en: new Date().toISOString() },
              { onConflict: "empresa_seguridad_id,sitio_id" });
    setGuardando(false);
    if (e1) { setMsg(e1.message); return; }
    setNuevoSitio(""); setExclusivo(false);
    await cargar();
  }

  async function quitar(rel: any) {
    if (!confirm(`¿Quitar el sitio "${rel.sitio?.nombre}" de esta empresa?`)) return;
    const { error: e1 } = await supabase.rpc("rpc_cancelar_registro", { p_tabla: "empresa_sitios", p_id: rel.id, p_motivo: "Desasignación de sitio" });
    if (e1) { setMsg(e1.message); return; }
    await cargar();
  }

  async function toggleExclusivo(rel: any) {
    const { error: e1 } = await supabase.from("empresa_sitios")
      .update({ exclusivo: !rel.exclusivo, actualizado_en: new Date().toISOString() }).eq("id", rel.id);
    if (e1) { setMsg(e1.message); return; }
    await cargar();
  }

  const nombre = (p: any) => `${p?.nombre ?? ""} ${p?.apellido_paterno ?? ""} ${p?.apellido_materno ?? ""}`.trim() || "—";
  const yaAsignados = new Set(asignados.map((a) => a.sitio?.id));

  if (error) return <div style={{ padding: 16, color: "#b00020" }}>{error}</div>;
  if (!emp) return <div style={{ padding: 16 }}>Cargando…</div>;

  return (
    <div style={{ padding: 16 }}>
      <VolverModulo href="/empresas-seguridad" label="Empresas de seguridad" />
      <h2 style={{ marginBottom: 4 }}>
        {emp.razon_social} <span style={{ fontWeight: 400, color: "#777", fontSize: 15 }}>{emp.folio}</span>
      </h2>

      <dl className="sc-kv" style={{ maxWidth: 560 }}>
        <dt>RFC</dt><dd>{emp.rfc ?? "—"}</dd>
        <dt>Registro autoridad</dt><dd>{emp.registro_autoridad ?? "—"}</dd>
        <dt>Contacto</dt><dd>{emp.contacto_nombre ?? "—"}{emp.contacto_tel ? ` · ${emp.contacto_tel}` : ""}</dd>
        <dt>Correo</dt><dd>{emp.contacto_correo ?? "—"}</dd>
        <dt>Domicilio</dt><dd>{emp.domicilio ?? "—"}</dd>
      </dl>

      {/* Sitios asignados */}
      <h3 style={{ marginTop: 22, marginBottom: 6 }}>Sitios que cubre ({asignados.length})</h3>
      <p className="dash-sub" style={{ marginTop: 0 }}>
        Los guardias de esta empresa solo entran al rol de turnos de los sitios aquí asignados.
        Marca <b>Exclusivo</b> si esta empresa es el único proveedor del sitio (excluye guardias internos y de otras empresas).
      </p>
      <div className="form-fila" style={{ alignItems: "center" }}>
        <select value={nuevoSitio} onChange={(e) => setNuevoSitio(e.target.value)} style={{ minWidth: "30ch" }}>
          <option value="">— Elegir sitio —</option>
          {sitiosAll.filter((s) => !yaAsignados.has(s.id)).map((s) => (
            <option key={s.id} value={s.id}>{s.nombre}{s.cliente?.razon_social ? ` · ${s.cliente.razon_social}` : ""}</option>
          ))}
        </select>
        <label className="dash-sub" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <input type="checkbox" checked={exclusivo} onChange={(e) => setExclusivo(e.target.checked)} /> Exclusivo
        </label>
        <button onClick={asignar} disabled={guardando}>{guardando ? "Asignando…" : "+ Asignar sitio"}</button>
      </div>
      {msg && <p style={{ color: "#b00020" }}>{msg}</p>}

      {asignados.length === 0 ? (
        <p className="dash-sub">Sin sitios asignados todavía.</p>
      ) : (
        <table style={{ marginTop: 8 }}>
          <thead><tr><th>Sitio</th><th>Cliente</th><th>Exclusivo</th><th></th></tr></thead>
          <tbody>
            {asignados.map((a) => (
              <tr key={a.id}>
                <td><Link href={`/sitios`} className="qbtn2" style={{ padding: 0, border: "none" }}>{a.sitio?.nombre ?? "—"}</Link></td>
                <td>{a.sitio?.cliente?.razon_social ?? "—"}</td>
                <td>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <input type="checkbox" checked={!!a.exclusivo} onChange={() => toggleExclusivo(a)} />
                    {a.exclusivo ? <span className="badge-activo">Exclusivo</span> : <span className="dash-sub">compartido</span>}
                  </label>
                </td>
                <td><button className="qbtn2" onClick={() => quitar(a)}>Quitar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* Guardias de la empresa */}
      <h3 style={{ marginTop: 22, marginBottom: 6 }}>Guardias de esta empresa ({guardias.length})</h3>
      {guardias.length === 0 ? (
        <p className="dash-sub">Aún no hay guardias registrados como externos de esta empresa. Regístralos en Guardias (tipo de contratación: Externo).</p>
      ) : (
        <table style={{ marginTop: 8 }}>
          <thead><tr><th>Gafete</th><th>Nombre</th><th>Categoría</th><th>Estado</th></tr></thead>
          <tbody>
            {guardias.map((g) => (
              <tr key={g.id}>
                <td>{g.numero_placa ?? "—"}</td>
                <td><Link href={`/personal/${g.id}`} className="qbtn2" style={{ padding: 0, border: "none" }}>{nombre(g.persona)}</Link></td>
                <td>{g.categoria ?? "—"}</td>
                <td>{g.estado_laboral}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
