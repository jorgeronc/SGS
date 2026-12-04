"use client";

import { useEffect, useRef, useState } from "react";
import ReporteOperativoContenido from "../Contenido";

// Vista de impresión del Reporte de operación: AppShell la renderiza SIN menú ni
// topbar (rutas que terminan en /imprimir). Lee el rango de la URL, muestra solo
// el reporte y dispara window.print() cuando los datos cargaron.
function fechaLocal(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function ReporteOperativoImprimir() {
  const [rango, setRango] = useState<{ desde: string; hasta: string } | null>(null);
  const impreso = useRef(false);

  useEffect(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      const hoy = fechaLocal(new Date());
      setRango({ desde: p.get("desde") || hoy, hasta: p.get("hasta") || hoy });
    } catch { setRango({ desde: fechaLocal(new Date()), hasta: fechaLocal(new Date()) }); }
  }, []);

  if (!rango) return null;

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 24, color: "var(--sc-text)" }}>
      <h1 style={{ margin: "0 0 2px", fontSize: 22 }}>Reporte de operación</h1>
      <ReporteOperativoContenido
        desde={rango.desde}
        hasta={rango.hasta}
        onCargado={() => { if (!impreso.current) { impreso.current = true; setTimeout(() => window.print(), 400); } }}
      />
    </div>
  );
}
