import AsyncStorage from "@react-native-async-storage/async-storage";
import * as FileSystem from "expo-file-system/legacy";
import { supabase, BUCKET_FOTOS } from "./supabase";
import { esErrorDeRed } from "./colaInspecciones";

// Cola offline de evidencias (Fase 2). La evidencia es WORM: perder una foto,
// audio o documento por falta de señal es el peor desenlace. El registro se
// intenta de inmediato y, si no hay conexión, se guarda en el dispositivo y se
// sincroniza al reconectar — conservando la información aunque se registre tarde.
//
// Decisiones clave:
//  - Los archivos NO van en base64 a AsyncStorage (reventarían el almacenamiento):
//    se COPIAN a un directorio durable y se suben en streaming (uploadAsync) al
//    reconectar, igual que la bodycam HD.
//  - Hora veraz: fecha_recoleccion y el evento de cadena de custodia (fecha_evento)
//    usan la hora REAL de captura; creado_en queda como la hora de sincronización.
//  - Idempotencia: client_id por captura; subirUna es reanudable (busca la
//    evidencia por client_id, sube medios a rutas deterministas con upsert y no
//    duplica cadena ni vínculo).

const CLAVE = "sgs_evidencias_pendientes";
const DIR = `${FileSystem.documentDirectory}evidencias_pend/`;

// Candado en memoria: evita drenados en paralelo (varios disparos al volver la
// red) que crearían la misma evidencia más de una vez (fue la causa del
// triplicado observado en pruebas).
let drenando = false;

export type KindMedio = "foto" | "video" | "audio" | "documento";

export interface MedioPend {
  kind: KindMedio;
  uri: string; // ruta local (original en el intento en vivo; copia durable al encolar)
  nombre: string;
  mime: string;
}

export interface EvidenciaPendiente {
  clientId: string;
  tipo: string | null;
  descripcion: string | null;
  lat: number | null;
  lng: number | null;
  correo: string | null;
  incidenteId: string | null;
  capturado_en: string; // ISO; hora real de recolección
  medios: MedioPend[];
}

function extDe(nombre: string, mime: string): string {
  const m = nombre.match(/\.([a-z0-9]+)$/i);
  if (m) return m[1].toLowerCase();
  if (mime.includes("png")) return "png";
  if (mime.includes("mp4")) return "mp4";
  if (mime.includes("m4a") || mime.includes("mpeg")) return "m4a";
  if (mime.includes("pdf")) return "pdf";
  return "jpg";
}

async function leerCola(): Promise<EvidenciaPendiente[]> {
  try {
    const raw = await AsyncStorage.getItem(CLAVE);
    return raw ? (JSON.parse(raw) as EvidenciaPendiente[]) : [];
  } catch {
    return [];
  }
}

async function escribirCola(cola: EvidenciaPendiente[]): Promise<void> {
  try {
    await AsyncStorage.setItem(CLAVE, JSON.stringify(cola));
  } catch {
    /* almacenamiento lleno: no rompe la app */
  }
}

export async function pendientesEvidencia(): Promise<number> {
  return (await leerCola()).length;
}

async function asegurarDir(): Promise<void> {
  try {
    const i = await FileSystem.getInfoAsync(DIR);
    if (!i.exists) await FileSystem.makeDirectoryAsync(DIR, { intermediates: true });
  } catch {
    /* ignore */
  }
}

// Copia los medios a un directorio durable (sobreviven hasta sincronizar). Si
// alguno no se puede copiar, se deja su uri original (best-effort).
async function copiarMediosDurable(clientId: string, medios: MedioPend[]): Promise<MedioPend[]> {
  await asegurarDir();
  const out: MedioPend[] = [];
  for (let i = 0; i < medios.length; i++) {
    const m = medios[i];
    const dest = `${DIR}${clientId}_${i}.${extDe(m.nombre, m.mime)}`;
    try {
      await FileSystem.copyAsync({ from: m.uri, to: dest });
      out.push({ ...m, uri: dest });
    } catch {
      out.push(m);
    }
  }
  return out;
}

async function borrarMediosDurable(medios: MedioPend[]): Promise<void> {
  for (const m of medios) {
    if (m.uri.startsWith(DIR)) {
      try { await FileSystem.deleteAsync(m.uri, { idempotent: true }); } catch { /* ignore */ }
    }
  }
}

// Sube UNA evidencia completa (evidencia + medios en streaming + cadena + vínculo).
// Reanudable e idempotente por client_id: si una parte ya quedó, no la duplica.
// `diferido` marca que se sincronizó fuera de línea (para distinguir en la web).
// Lanza si algo del núcleo falla (red o servidor), para reencolar / informar.
async function subirUna(p: EvidenciaPendiente, diferido: boolean): Promise<void> {
  const gps = p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : null;
  const baseDatos = {
    gps, origen: "app_movil", client_id: p.clientId, capturado_en: p.capturado_en,
    diferido: diferido || undefined,
  };

  // 1) Buscar o crear la evidencia (idempotente por client_id).
  let evId: string | null = null;
  const { data: ya } = await supabase
    .from("evidencias").select("id").eq("datos_adicionales->>client_id", p.clientId).maybeSingle();
  evId = (ya as any)?.id ?? null;

  if (!evId) {
    const { data: ev, error } = await supabase
      .from("evidencias")
      .insert({
        tipo: p.tipo,
        descripcion: p.descripcion,
        estado_evidencia: "recolectada",
        fecha_recoleccion: p.capturado_en,
        datos_adicionales: baseDatos,
      })
      .select("id")
      .single();
    if (error) {
      // 23505 = unique_violation: otra ejecución creó esta misma captura
      // (mismo client_id) en una carrera. La reusamos en vez de duplicar.
      if (String((error as any).code) === "23505") {
        const { data: again } = await supabase
          .from("evidencias").select("id").eq("datos_adicionales->>client_id", p.clientId).maybeSingle();
        evId = (again as any)?.id ?? null;
        if (!evId) throw error;
      } else {
        throw error;
      }
    } else {
      evId = (ev as any).id as string;
    }
  }

  // 2) Subir medios en streaming a rutas DETERMINISTAS (con upsert: reintentar
  //    sobrescribe el mismo objeto, no duplica archivos en Storage).
  const fotos: string[] = [];
  const archivos: { path: string; tipo: KindMedio; mime: string; nombre: string }[] = [];
  for (let i = 0; i < p.medios.length; i++) {
    const m = p.medios[i];
    const path = `evidencias/${evId}/${p.clientId}_${i}.${extDe(m.nombre, m.mime)}`;
    const { data: signed, error: eSign } = await supabase.storage.from(BUCKET_FOTOS).createSignedUploadUrl(path);
    if (eSign || !signed?.signedUrl) throw eSign ?? new Error("No se pudo firmar la subida del medio.");
    const res = await FileSystem.uploadAsync(signed.signedUrl, m.uri, {
      httpMethod: "PUT",
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: { "content-type": m.mime, "x-upsert": "true" },
    });
    if (res.status < 200 || res.status >= 300) throw new Error(`HTTP ${res.status} al subir medio`);
    if (m.kind === "foto") fotos.push(path);
    else archivos.push({ path, tipo: m.kind, mime: m.mime, nombre: m.nombre });
  }
  if (p.medios.length) {
    await supabase
      .from("evidencias")
      .update({ fotografias: fotos, datos_adicionales: { ...baseDatos, archivos }, actualizado_en: new Date().toISOString() })
      .eq("id", evId);
  }

  // 3) Cadena de custodia: el evento OCURRIÓ en la hora de captura (fecha_evento),
  //    aunque se REGISTRE (creado_en) al sincronizar. No duplicar si ya existe.
  const { data: cc } = await supabase
    .from("cadena_custodia").select("id").eq("evidencia_id", evId).eq("tipo_evento", "recoleccion").limit(1).maybeSingle();
  if (!cc) {
    await supabase.from("cadena_custodia").insert({
      evidencia_id: evId,
      tipo_evento: "recoleccion",
      responsable: p.correo,
      ubicacion: gps ? `${p.lat}, ${p.lng}` : null,
      fecha_evento: p.capturado_en,
      notas: diferido ? "Recolección en campo (app móvil) · registrada fuera de línea." : "Recolección en campo desde la app móvil.",
    });
  }

  // 4) Vínculo al incidente (si viene de un informe). No duplicar.
  if (p.incidenteId) {
    const { data: vi } = await supabase
      .from("vinculos").select("id")
      .eq("entidad_origen_tipo", "incidente").eq("entidad_origen_id", p.incidenteId)
      .eq("entidad_destino_tipo", "evidencia").eq("entidad_destino_id", evId).limit(1).maybeSingle();
    if (!vi) {
      await supabase.from("vinculos").insert({
        entidad_origen_tipo: "incidente", entidad_origen_id: p.incidenteId,
        entidad_destino_tipo: "evidencia", entidad_destino_id: evId,
        tipo_relacion: "EVIDENCIA",
      });
    }
  }
}

// Guarda una evidencia: intenta subirla; si no hay conexión, copia los archivos a
// disco durable y la encola (nunca se pierde). Un error de servidor NO se encola:
// se informa de inmediato (dato inválido, etc.).
export async function guardarEvidencia(
  p: EvidenciaPendiente
): Promise<{ subida: boolean; offline?: boolean; error?: string }> {
  try {
    await subirUna(p, false);
    return { subida: true };
  } catch (e: any) {
    if (esErrorDeRed(e)) {
      const durables = await copiarMediosDurable(p.clientId, p.medios);
      const cola = await leerCola();
      cola.push({ ...p, medios: durables });
      await escribirCola(cola);
      return { subida: false, offline: true };
    }
    return { subida: false, offline: false, error: e?.message ?? String(e) };
  }
}

// Reintenta subir las evidencias pendientes. Conserva en cola cualquier fallo
// (evidencia = no perder); solo libera los archivos del disco al subir con éxito.
export async function sincronizarEvidencias(): Promise<number> {
  if (drenando) return 0; // otro drenado ya está en curso
  drenando = true;
  try {
    const cola = await leerCola();
    if (!cola.length) return 0;
    const quedan: EvidenciaPendiente[] = [];
    let subidas = 0;
    for (const p of cola) {
      try {
        await subirUna(p, true);
        await borrarMediosDurable(p.medios);
        subidas++;
      } catch {
        quedan.push(p);
      }
    }
    await escribirCola(quedan);
    return subidas;
  } finally {
    drenando = false;
  }
}
