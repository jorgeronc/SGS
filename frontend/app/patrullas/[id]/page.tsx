"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import FotosPanel from "@/app/components/FotosPanel";
import VolverModulo from "@/app/components/VolverModulo";
import { ESTATUS_LISTA as ESTATUS, ESTATUS_UNIDAD, PillUnidad } from "../estatus";

const nombrePersona = (p: any) => (p?.persona ? `${p.persona.nombre ?? ""} ${p.persona.apellido_paterno ?? ""} ${p.persona.apellido_materno ?? ""}`.trim() : "—");

export default function PatrullaDetallePage() {
  const params = useParams<{ id: string }>();
  const [p, setP] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [supervisores, setSupervisores] = useState<any[]>([]); // personal con cuenta de rol supervisor/coordinador
  const [editando, setEditando] = useState(false);
  const [b, setB] = useState<any>({}); // borrador de edición

  async function cargar() {
    const { data, error } = await supabase.from("patrullas").select("*").eq("id", params.id).maybeSingle();
    if (error) { setError(error.message); return; }
    setP(data);
    supabase.rpc("rpc_registrar_bitacora", { p_tipo_accion: "CONSULTAR", p_entidad_tipo: "patrullas", p_entidad_id: params.id, p_modulo: "patrullas" });
  }
  useEffect(() => { cargar(); /* eslint-disable-next-line */ }, [params.id]);

  // Personal asignable: con cuenta ligada de rol supervisor o coordinador.
  useEffect(() => {
    (async () => {
      const [{ data: per }, { data: perf }] = await Promise.all([
        supabase.from("personal").select("id, usuario_id, persona:personas(nombre, apellido_paterno, apellido_materno)").eq("estatus", "activo").eq("estado_laboral", "activo"),
        supabase.from("usuarios_perfil").select("id, rol"),
      ]);
      const rol = new Map(((perf as any[]) ?? []).map((x) => [x.id, x.rol]));
      setSupervisores(((per as any[]) ?? []).filter((x) => x.usuario_id && ["supervisor", "coordinador"].includes(rol.get(x.usuario_id))));
    })();
  }, []);

  async function asignar(personalId: string) {
    if (!p) return;
    setGuardando(true); setError(null);
    const { error } = await supabase.from("patrullas").update({ asignado_personal_id: personalId || null, actualizado_en: new Date().toISOString() }).eq("id", p.id);
    setGuardando(false);
    if (error) { setError(error.message); return; }
    setP({ ...p, asignado_personal_id: personalId || null });
  }

  async function fijar(nuevo: string) {
    if (!p) return;
    setGuardando(true); setError(null);
    const { error } = await supabase.from("patrullas").update({ estatus_unidad: nuevo, actualizado_en: new Date().toISOString() }).eq("id", p.id);
    setGuardando(false);
    if (error) { setError(error.message); return; }
    setP({ ...p, estatus_unidad: nuevo });
  }

  function iniciarEdicion() {
    if (!p) return;
    setB({
      numero: p.numero ?? "", tipo: p.tipo ?? "", marca: p.marca ?? "", modelo: p.modelo ?? "",
      placas: p.placas ?? "", anio: p.anio ?? "", color: p.color ?? "", numero_serie: p.numero_serie ?? "",
    });
    setError(null); setEditando(true);
  }

  async function guardar() {
    if (!p) return;
    setGuardando(true); setError(null);
    const { error } = await supabase.from("patrullas").update({
      numero: b.numero || null, tipo: b.tipo || null, marca: b.marca || null, modelo: b.modelo || null,
      placas: b.placas || null, anio: b.anio ? Number(b.anio) : null, color: b.color || null,
      numero_serie: b.numero_serie || null, actualizado_en: new Date().toISOString(),
    }).eq("id", p.id);
    setGuardando(false);
    if (error) { setError(error.message); return; }
    setEditando(false); cargar();
  }

  if (!p) return <main className="contenedor">{error ? <p style={{ color: "#b00020" }}>{error}</p> : <p>Cargando...</p>}</main>;

  const puedeEditar = p.estatus === "activo";
  const card: React.CSSProperties = { display: "flex", gap: 20, flexWrap: "wrap", border: "1px solid var(--sc-card-line)", borderRadius: 14, padding: 16, background: "var(--sc-content)" };

  return (
    <main className="contenedor">
      <VolverModulo href="/patrullas" label="Volver a Unidades" />
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 2 }}>
        <h2 style={{ margin: 0 }}>{p.folio ? `[${p.folio}] ` : ""}Unidad #{p.numero ?? "—"}</h2>
        <PillUnidad v={p.estatus_unidad} />
        <span className={p.estatus === "activo" ? "badge-activo" : "badge-cancelado"}>{p.estatus}{p.estatus === "cancelado" && p.motivo_cancelacion ? ` — ${p.motivo_cancelacion}` : ""}</span>
      </div>
      <p className="dash-sub" style={{ marginTop: 0 }}>{`${p.tipo ?? ""} ${p.marca ?? ""} ${p.modelo ?? ""}`.trim() || "—"}{p.placas ? ` · Placas ${p.placas}` : ""}</p>

      <div style={card}>
        <div style={{ flex: "0 0 260px", maxWidth: "100%" }}>
          <FotosPanel tabla="patrullas" id={params.id} />
        </div>
        <div style={{ flex: "1 1 340px", minWidth: 260 }}>
          {!editando ? (
            <>
              <dl className="sc-kv">
                <dt>Número</dt><dd>{p.numero ?? "—"}</dd>
                <dt>Tipo</dt><dd>{p.tipo ?? "—"}</dd>
                <dt>Marca / Modelo</dt><dd>{`${p.marca ?? ""} ${p.modelo ?? ""}`.trim() || "—"}</dd>
                <dt>Placas</dt><dd>{p.placas ?? "—"}</dd>
                <dt>Año / Color</dt><dd>{[p.anio, p.color].filter(Boolean).join(" · ") || "—"}</dd>
                <dt>Número de serie</dt><dd>{p.numero_serie ?? "—"}</dd>
                <dt>Supervisor asignado</dt><dd>{p.asignado_personal_id ? (nombrePersona(supervisores.find((s) => s.id === p.asignado_personal_id)) || "Asignado") : "—"}</dd>
              </dl>
              {puedeEditar && (
                <div className="form-fila" style={{ marginTop: 10 }}>
                  <button onClick={iniciarEdicion}>✎ Editar</button>
                </div>
              )}
            </>
          ) : (
            <div>
              <div className="form-fila">
                <input placeholder="Número" value={b.numero} onChange={(e) => setB((x: any) => ({ ...x, numero: e.target.value }))} />
                <input placeholder="Tipo" value={b.tipo} onChange={(e) => setB((x: any) => ({ ...x, tipo: e.target.value }))} />
              </div>
              <div className="form-fila">
                <input placeholder="Marca" value={b.marca} onChange={(e) => setB((x: any) => ({ ...x, marca: e.target.value }))} />
                <input placeholder="Modelo" value={b.modelo} onChange={(e) => setB((x: any) => ({ ...x, modelo: e.target.value }))} />
              </div>
              <div className="form-fila">
                <input placeholder="Placas" value={b.placas} onChange={(e) => setB((x: any) => ({ ...x, placas: e.target.value }))} />
                <input placeholder="Año" type="number" value={b.anio} onChange={(e) => setB((x: any) => ({ ...x, anio: e.target.value }))} />
                <input placeholder="Color" value={b.color} onChange={(e) => setB((x: any) => ({ ...x, color: e.target.value }))} />
              </div>
              <div className="form-fila">
                <input placeholder="Número de serie" value={b.numero_serie} onChange={(e) => setB((x: any) => ({ ...x, numero_serie: e.target.value }))} style={{ flex: 1 }} />
              </div>
              <div className="form-fila" style={{ marginTop: 6 }}>
                <button onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</button>
                <button type="button" className="secundario" onClick={() => setEditando(false)} disabled={guardando}>Cancelar</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <h3>Estatus operativo</h3>
      <div className="form-fila">
        {ESTATUS.map((s) => (
          <button key={s} type="button"
            disabled={p.estatus !== "activo" || guardando || p.estatus_unidad === s}
            onClick={() => fijar(s)}
            style={{ background: p.estatus_unidad === s ? ESTATUS_UNIDAD[s]?.bg : undefined, color: p.estatus_unidad === s ? "#fff" : undefined }}>
            {ESTATUS_UNIDAD[s]?.label ?? s}
          </button>
        ))}
      </div>
      <p className="dash-sub">El despacho cambia este estatus automáticamente (en rutina al despachar, disponible al cerrar). Aquí puedes ajustarlo manualmente.</p>

      <h3>Supervisor asignado</h3>
      <div className="form-fila">
        <select value={p.asignado_personal_id ?? ""} disabled={p.estatus !== "activo" || guardando} onChange={(e) => asignar(e.target.value)} style={{ flex: 2, maxWidth: 420 }}>
          <option value="">— Sin asignar —</option>
          {supervisores.map((s) => <option key={s.id} value={s.id}>{nombrePersona(s)}</option>)}
        </select>
      </div>
      <p className="dash-sub">La unidad queda ligada a este supervisor/coordinador; el dato llega al móvil como su unidad y permite seguir su recorrido. {supervisores.length === 0 ? "No hay personal con cuenta de rol supervisor/coordinador." : ""}</p>

      {error && <p style={{ color: "#b00020" }}>{error}</p>}
    </main>
  );
}
