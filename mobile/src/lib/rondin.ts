import * as Location from "expo-location";
import { getMiOficialValido } from "./oficial";
import { guardarRondin } from "./colaRondines";

export interface RondinResultado {
  ok: boolean;
  offline?: boolean;      // true: no había señal; el paso quedó en cola y subirá al reconectar
  error?: string;
  punto?: string;
  distancia_m?: number | null;
  dentro?: boolean | null;
  radio_m?: number;
  margen_m?: number;
  metodo?: "qr" | "nfc";
}

// Registra el paso de un guardia por un punto de control (por su código QR/NFC).
// Toma la identidad del guardia ("Mi elemento") y el GPS (capturado AQUÍ, en el
// momento del escaneo) y lo entrega a la cola de rondines: si hay señal se envía
// de inmediato (rpc_rondin_marcar calcula distancia↔geocerca y la devuelve para
// avisar al guardia); si NO hay señal, el paso se guarda en el dispositivo con su
// hora real y se sincroniza al reconectar — sin perder el cumplimiento del rondín.
export async function marcarRondin(
  codigo: string,
  novedad?: string,
  metodo: "qr" | "nfc" = "qr"
): Promise<RondinResultado> {
  const cod = codigo.trim();
  if (!cod) return { ok: false, error: "Código vacío." };

  const oficial = await getMiOficialValido();

  let lat: number | null = null;
  let lng: number | null = null;
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    const ok = perm.granted || (await Location.requestForegroundPermissionsAsync()).granted;
    if (ok) {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      lat = pos.coords.latitude;
      lng = pos.coords.longitude;
    }
  } catch {
    /* sin GPS: el paso igual se registra (sin validación de geocerca) */
  }

  const clientId = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const { subida, offline, error, resultado } = await guardarRondin({
    clientId,
    codigo: cod,
    personalId: oficial?.personalId ?? null,
    turnoId: null,
    lat,
    lng,
    novedad: novedad?.trim() || null,
    metodo,
    capturado_en: new Date().toISOString(),
  });

  // Sin señal: el paso quedó guardado y se enviará al reconectar.
  if (offline) return { ok: true, offline: true, metodo };
  // Error real del servidor (p. ej. código de punto no reconocido).
  if (!subida) return { ok: false, error };

  const r = (resultado ?? {}) as any;
  return {
    ok: true, metodo,
    punto: r.punto ?? undefined,
    distancia_m: r.distancia_m ?? null,
    dentro: r.dentro ?? null,
    radio_m: r.radio_m,
    margen_m: r.margen_m,
  };
}
