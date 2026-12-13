"use client";

import { ReactNode, useEffect } from "react";

// Barra flotante de guardar (SGS). Se queda pegada al pie de la columna mientras
// se edita un formulario largo, para que Guardar siempre esté a la vista.
// Reutilizable en cualquier pantalla de edición a pantalla completa.
//
// Colócala como ÚLTIMO hijo de la columna del formulario (no del layout global)
// y evita ancestros con overflow:hidden/auto (rompen position:sticky).
//
// Mejoras sobre la spec de SCP: error dentro de la barra, estado "sin cambios"
// (sucio), aviso al salir con cambios sin guardar y atajo ⌘/Ctrl+S.
type Props = {
  visible: boolean;               // normalmente === editando
  registro: string;               // nombre corto en minúsculas: "turno", "guardia", …
  guardando: boolean;
  esNuevo?: boolean;              // alta nueva a pantalla completa
  sucio?: boolean;               // hay cambios respecto al guardado (default true)
  error?: string | null;         // se muestra dentro de la barra (línea roja)
  onGuardar: () => void;
  onDescartar?: () => void;      // si no se pasa, no se muestra la secundaria
  extra?: ReactNode;             // acciones propias de la pantalla (p. ej. "Activar")
  avisarAlSalir?: boolean;       // beforeunload si hay cambios (default true)
  atajoTeclado?: boolean;        // ⌘/Ctrl+S para guardar (default true)
  textoGuardar?: string;         // etiqueta primaria completa (override)
};

export default function BarraGuardar({
  visible, registro, guardando, esNuevo = false, sucio = true, error,
  onGuardar, onDescartar, extra, avisarAlSalir = true, atajoTeclado = true, textoGuardar,
}: Props) {
  const puedeGuardar = !guardando && (esNuevo || sucio);

  // Aviso del navegador al salir con cambios sin guardar.
  useEffect(() => {
    if (!visible || !avisarAlSalir || !(esNuevo || sucio)) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [visible, avisarAlSalir, esNuevo, sucio]);

  // Atajo ⌘/Ctrl + S mientras la barra está visible.
  useEffect(() => {
    if (!visible || !atajoTeclado) return;
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "s" || e.key === "S")) {
        e.preventDefault();
        if (!guardando && (esNuevo || sucio)) onGuardar();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [visible, atajoTeclado, guardando, esNuevo, sucio, onGuardar]);

  if (!visible) return null;
  const etiqueta = textoGuardar ?? `${esNuevo ? "Crear" : "Guardar"} ${registro}`;

  return (
    <div className="sgs-savebar" role="region" aria-label="Guardar cambios">
      <span className="dot" aria-hidden="true" />
      <span className="msg">
        {esNuevo ? `Nuevo ${registro} · aún no se guarda` : sucio ? "Editando · cambios sin guardar" : "Editando · sin cambios"}
      </span>
      {error && <span className="err">{error}</span>}
      <div className="sp">
        {extra}
        {onDescartar && (
          <button type="button" className="sgs-sbtn ghost" onClick={onDescartar} disabled={guardando}>
            {esNuevo ? "Cancelar" : "Descartar"}
          </button>
        )}
        <button type="button" className="sgs-sbtn pri" onClick={onGuardar} disabled={!puedeGuardar}>
          {guardando ? "Guardando…" : etiqueta}
        </button>
      </div>
    </div>
  );
}
