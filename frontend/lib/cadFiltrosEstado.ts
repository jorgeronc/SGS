// Filtros de la Central de Despacho que sobreviven la navegación entre módulos
// (SPA): viven en memoria a nivel de módulo, así que persisten mientras la app
// siga cargada y se LIMPIAN al cerrar sesión (onAuthStateChange 'SIGNED_OUT').
// Al entrar al módulo sin filtros guardados, la página aplica el default "Hoy".
//
// Mismo patrón que lib/mapaOperacionalEstado.ts.

import { supabase } from "@/lib/supabaseClient";

export interface CadFiltros {
  estatus: string;
  prioridad: string;
  despacho: string;
  desde: string;
  hasta: string;
  preset: "hoy" | "7" | "30" | "";
  ubicacion: string;
  guardia: string;
  limite: number;
}

let estado: CadFiltros | null = null; // null = aún sin fijar → la página usa "Hoy"

export function getFiltrosCad(): CadFiltros | null { return estado; }
export function setFiltrosCad(f: CadFiltros) { estado = f; }
export function limpiarFiltrosCad() { estado = null; }

// Limpia los filtros al cerrar sesión. Idempotente (una sola suscripción).
let cableado = false;
export function limpiarFiltrosCadAlCerrarSesion() {
  if (cableado) return;
  cableado = true;
  supabase.auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT") limpiarFiltrosCad(); });
}
