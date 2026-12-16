import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";
import { esErrorDeRed } from "./colaInspecciones";

// Cola offline de rondines (Fase 1). El rondín es cumplimiento de trabajo: lo
// importante es COMPROBAR que el guardia pasó por el punto, aunque el registro
// suba minutos después al recuperar señal. El paso se intenta enviar de
// inmediato y, si no hay conexión, se guarda en el dispositivo para reintentar
// (al abrir/enfocar la app o en cuanto vuelve la red).
//
// Clave: la hora REAL del paso (capturado_en) viaja al servidor como p_ts, así
// que fecha_hora refleja cuándo ocurrió, no cuándo se sincronizó. El client_id
// (UUID por captura) evita duplicados si un reintento se solapa con un envío que
// sí había entrado.

const CLAVE = "sgs_rondines_pendientes";

// Candado en memoria: evita drenados en paralelo (varios disparos al volver la
// red) que insertarían el mismo paso más de una vez.
let drenando = false;

export interface RondinPendiente {
  clientId: string;
  codigo: string;
  personalId: string | null;
  turnoId: string | null;
  lat: number | null;
  lng: number | null;
  novedad: string | null;
  metodo: "qr" | "nfc";
  capturado_en: string; // ISO; hora real del escaneo
}

async function leerCola(): Promise<RondinPendiente[]> {
  try {
    const raw = await AsyncStorage.getItem(CLAVE);
    return raw ? (JSON.parse(raw) as RondinPendiente[]) : [];
  } catch {
    return [];
  }
}

async function escribirCola(cola: RondinPendiente[]): Promise<void> {
  try {
    await AsyncStorage.setItem(CLAVE, JSON.stringify(cola));
  } catch {
    /* almacenamiento lleno: se pierde el respaldo, pero no rompe la app */
  }
}

export async function pendientesRondin(): Promise<number> {
  return (await leerCola()).length;
}

// Envía UN paso al servidor. `diferido` = true cuando se sincroniza tarde
// (desde la cola), false cuando es el intento en vivo. Lanza si falla, para que
// el llamador reencole / lo conserve en la cola.
async function subirUno(p: RondinPendiente, diferido: boolean): Promise<any> {
  const { data, error } = await supabase.rpc("rpc_rondin_marcar", {
    p_codigo: p.codigo,
    p_personal: p.personalId,
    p_lat: p.lat,
    p_lng: p.lng,
    p_novedad: p.novedad,
    p_metodo: p.metodo,
    p_ts: p.capturado_en,
    p_client_id: p.clientId,
    p_diferido: diferido,
  });
  if (error) throw error;
  return data;
}

// Guarda un rondín: intenta enviarlo; si no hay conexión, lo encola para
// reintentar (nunca se pierde). Distingue "sin conexión" (fetch) de un error de
// servidor (p. ej. código de punto inválido), para no mentir en el mensaje.
export async function guardarRondin(
  p: RondinPendiente
): Promise<{ subida: boolean; offline?: boolean; error?: string; resultado?: any }> {
  try {
    const resultado = await subirUno(p, false);
    return { subida: true, resultado };
  } catch (e: any) {
    const red = esErrorDeRed(e);
    if (red) {
      // Sin conexión: se encola para sincronizar al reconectar.
      const cola = await leerCola();
      cola.push(p);
      await escribirCola(cola);
      return { subida: false, offline: true };
    }
    // Error real del servidor (código inválido, etc.): NO se encola, se informa.
    return { subida: false, offline: false, error: e?.message ?? String(e) };
  }
}

// Reintenta subir los rondines pendientes. Devuelve cuántos se subieron.
// Un error de servidor (no de red) también descarta el pendiente, para no dejar
// atascada la cola con un paso que el servidor nunca aceptará.
export async function sincronizarRondines(): Promise<number> {
  if (drenando) return 0; // otro drenado ya está en curso
  drenando = true;
  try {
    const cola = await leerCola();
    if (!cola.length) return 0;
    const quedan: RondinPendiente[] = [];
    let subidas = 0;
    for (const p of cola) {
      try {
        await subirUno(p, true);
        subidas++;
      } catch (e: any) {
        if (esErrorDeRed(e)) quedan.push(p); // sigue sin señal: conservar
        // error de servidor: se descarta (no se reencola)
      }
    }
    await escribirCola(quedan);
    return subidas;
  } finally {
    drenando = false;
  }
}
