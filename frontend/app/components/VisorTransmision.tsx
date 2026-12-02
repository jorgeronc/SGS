"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { iceServers } from "@/lib/turn";

// Visor de la transmisión en vivo del oficial (bodycam). Se conecta por WebRTC:
// el teléfono es la fuente; este componente recibe y muestra el video. La
// señalización (oferta/respuesta/ICE) viaja por Supabase Realtime broadcast en
// el canal `tx:{id}`.
//
// GRABACIÓN (evidencia): mientras el despacho ve, se graba lo recibido con
// MediaRecorder; se sube al bucket privado 'videos' y se registra como evidencia
// con su cadena de custodia.
//   #1 Segmentación por tamaño: cada archivo se cierra a ~45 MB (tope de 50 MB de
//      Storage) y se anexa como parte adicional de la MISMA evidencia. Así una
//      alerta larga no se pierde por exceder el tamaño.
//   #2 Un solo grabador: si varios operadores ven la misma alerta, solo UNO graba
//      y sube (elegido por presencia del canal), evitando copias duplicadas.
const SEGMENT_BYTES = 45 * 1024 * 1024; // corta el archivo antes del tope de 50 MB

export default function VisorTransmision({ transmisionId }: { transmisionId: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [estado, setEstado] = useState<"conectando" | "en_vivo" | "finalizada" | "error">("conectando");
  const [grabacion, setGrabacion] = useState<"inactiva" | "grabando" | "guardando" | "guardada" | "error">("inactiva");

  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const bytesRef = useRef<number>(0);          // bytes acumulados del segmento actual
  const segRef = useRef<number>(0);            // índice de segmento
  const inicioSegRef = useRef<number>(0);      // inicio del segmento (para su duración)
  const duracionTotalRef = useRef<number>(0);  // duración total acumulada (seg)
  const rotandoRef = useRef(false);            // evita disparar la rotación dos veces
  const finalizadaRef = useRef(false);         // la grabación ya terminó
  const posterRef = useRef<Blob | null>(null); // cuadro para la miniatura de la lista
  const streamRef = useRef<MediaStream | null>(null);
  const esLiderRef = useRef(false);            // este visor es el grabador elegido (#2)
  const evidenciaIdRef = useRef<string | null>(null);
  const txMetaRef = useRef<any | null>(null);  // metadatos de la transmisión (una vez)
  const colaRef = useRef<Promise<any>>(Promise.resolve()); // serializa subidas/anexos

  useEffect(() => {
    let pc: RTCPeerConnection | null = null;
    let cancelado = false;
    const selfId = (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`);
    const joinedAt = Date.now();
    const mime = typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
      ? "video/webm;codecs=vp8,opus"
      : "video/webm";

    const canal = supabase.channel(`tx:${transmisionId}`, {
      config: { broadcast: { self: false }, presence: { key: selfId } },
    });

    function streamVivo() {
      const s = streamRef.current;
      return !!s && s.getVideoTracks().some((t) => t.readyState === "live");
    }

    // Captura un cuadro del video para usarlo como miniatura de la evidencia.
    function capturarPoster() {
      try {
        const v = videoRef.current;
        if (!v || !v.videoWidth) return;
        const w = Math.min(v.videoWidth, 640);
        const h = Math.round((v.videoHeight / v.videoWidth) * w);
        const canvas = document.createElement("canvas");
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(v, 0, 0, w, h);
        canvas.toBlob((b) => { if (b) posterRef.current = b; }, "image/jpeg", 0.7);
      } catch { /* ignore */ }
    }

    // Arranca un nuevo segmento de grabación sobre el stream recibido.
    function iniciarSegmento() {
      const stream = streamRef.current;
      if (!stream || finalizadaRef.current) return;
      try {
        const rec = new MediaRecorder(stream, { mimeType: mime });
        chunksRef.current = [];
        bytesRef.current = 0;
        rotandoRef.current = false;
        inicioSegRef.current = Date.now();
        rec.ondataavailable = (e) => {
          if (!e.data || e.data.size === 0) return;
          chunksRef.current.push(e.data);
          bytesRef.current += e.data.size;
          // #1 corta el archivo antes del tope de 50 MB de Storage.
          if (bytesRef.current >= SEGMENT_BYTES && !rotandoRef.current && !finalizadaRef.current) {
            rotandoRef.current = true;
            try { if (rec.state !== "inactive") rec.stop(); } catch { /* ignore */ }
          }
        };
        rec.onstop = () => {
          const blob = new Blob(chunksRef.current, { type: rec.mimeType || mime });
          chunksRef.current = [];
          const seq = segRef.current;
          const durSeg = Math.round((Date.now() - inicioSegRef.current) / 1000);
          const seguir = !finalizadaRef.current && esLiderRef.current && streamVivo();
          if (seguir) { segRef.current = seq + 1; iniciarSegmento(); } // reinicia ya (gap mínimo)
          const p = encolarSubida(blob, seq, durSeg);
          if (!seguir) p.then(() => setGrabacion((g) => (g === "error" ? g : "guardada")));
        };
        rec.start(1000); // junta en fragmentos de 1 s
        recRef.current = rec;
        if (esLiderRef.current) setGrabacion("grabando");
      } catch {
        setGrabacion("error");
      }
    }

    // Solo el líder graba; arranca si aún no está grabando y hay señal.
    function quizaGrabar() {
      if (!esLiderRef.current || recRef.current || !streamRef.current || finalizadaRef.current) return;
      iniciarSegmento();
    }

    // Termina la grabación: cierra el segmento en curso (que se sube) sin reiniciar.
    function finalizar() {
      if (finalizadaRef.current) return;
      finalizadaRef.current = true;
      const rec = recRef.current;
      if (!rec) return;              // visores que no son el grabador no tienen rec
      recRef.current = null;
      setGrabacion("guardando");
      try { if (rec.state !== "inactive") rec.stop(); } catch { /* ignore */ }
    }

    // Encola (serializa) la subida de un segmento y su registro como evidencia.
    function encolarSubida(blob: Blob, seq: number, durSeg: number) {
      colaRef.current = colaRef.current.then(() => subirSegmento(blob, seq, durSeg)).catch(() => {});
      return colaRef.current;
    }

    async function subirSegmento(blob: Blob, seq: number, durSeg: number) {
      if (!blob || blob.size === 0) return;
      const ruta = `transmisiones/${transmisionId}/${seq}_${Date.now()}.webm`;
      const { error: errUp } = await supabase.storage.from("videos").upload(ruta, blob, { contentType: "video/webm", upsert: false });
      if (errUp) { setGrabacion("error"); return; }
      duracionTotalRef.current += durSeg;

      // Metadatos de la transmisión (una sola vez). También recupera una evidencia
      // ya existente (p. ej. si otro grabador anterior la creó) para anexar, no duplicar.
      if (!txMetaRef.current) {
        const { data: tx } = await supabase
          .from("transmisiones")
          .select("folio, bodycam_folio, bodycam_id, despacho_id, llamada_id, personal_id, evidencia_id, personal:personal(numero_placa, rango, persona:personas(nombre, apellido_paterno, apellido_materno)), patrulla:patrullas(numero)")
          .eq("id", transmisionId)
          .maybeSingle();
        txMetaRef.current = tx ?? {};
        if (!evidenciaIdRef.current && (tx as any)?.evidencia_id) evidenciaIdRef.current = (tx as any).evidencia_id;
      }
      const tx = txMetaRef.current;
      const per = tx?.personal;
      const nombre = per?.persona ? `${per.persona.nombre ?? ""} ${per.persona.apellido_paterno ?? ""} ${per.persona.apellido_materno ?? ""}`.trim() : "";
      const elemento = [per?.rango, nombre, per?.numero_placa ? `#${per.numero_placa}` : ""].filter(Boolean).join(" ").trim();
      const patNum = tx?.patrulla?.numero;
      const unidadTxt = patNum ? `Unidad #${patNum}` : "";
      const txFolio = tx?.folio ?? transmisionId;
      const bodycamFolio = tx?.bodycam_folio ?? null;

      if (!evidenciaIdRef.current) {
        // Primera parte: crea la evidencia con la lista de rutas (video_rutas).
        const { data: u } = await supabase.auth.getUser();
        const responsable = u.user?.email ?? "despacho";
        const { data: ev } = await supabase.from("evidencias").insert({
          tipo: "video_bodycam",
          descripcion: `Video ${bodycamFolio ? `bodycam ${bodycamFolio}` : `transmisión ${txFolio}`} — ${elemento || "elemento sin identificar"}${unidadTxt ? " · " + unidadTxt : ""}.`,
          estado_evidencia: "recolectada",
          fecha_recoleccion: new Date().toISOString(),
          datos_adicionales: {
            bucket: "videos", video_ruta: ruta, video_rutas: [ruta],
            transmision_id: transmisionId, transmision_folio: txFolio,
            bodycam_folio: bodycamFolio, bodycam_id: tx?.bodycam_id ?? null,
            duracion_seg: duracionTotalRef.current, personal_id: tx?.personal_id ?? null,
            elemento, unidad: unidadTxt,
          },
        }).select("id").single();

        const evidenciaId = (ev as any)?.id;
        if (!evidenciaId) { setGrabacion("error"); return; }
        evidenciaIdRef.current = evidenciaId;

        if (posterRef.current) {
          const posterPath = `evidencias/${evidenciaId}/poster_${Date.now()}.jpg`;
          const { error: ep } = await supabase.storage.from("fotos").upload(posterPath, posterRef.current, { contentType: "image/jpeg", upsert: false });
          if (!ep) {
            await supabase.from("evidencias").update({ fotografias: [posterPath], actualizado_en: new Date().toISOString() }).eq("id", evidenciaId);
          }
        }
        await supabase.from("cadena_custodia").insert({
          evidencia_id: evidenciaId,
          tipo_evento: "recoleccion",
          responsable,
          ubicacion: "Almacenamiento digital (bucket privado 'videos')",
          notas: `Grabación de la transmisión ${txFolio}${bodycamFolio ? ` · Bodycam ${bodycamFolio}` : ""} (parte 1). Elemento: ${elemento || "sin identificar"}${unidadTxt ? " · " + unidadTxt : ""}. Registrada por el despacho.`,
        });
        await supabase.from("transmisiones")
          .update({ video_ruta: ruta, duracion_seg: duracionTotalRef.current, evidencia_id: evidenciaId, actualizado_en: new Date().toISOString() })
          .eq("id", transmisionId);
      } else {
        // Parte adicional: anexa la ruta a la misma evidencia + nota de custodia.
        const evidenciaId = evidenciaIdRef.current;
        const { data: evRow } = await supabase.from("evidencias").select("datos_adicionales").eq("id", evidenciaId).maybeSingle();
        const da = ((evRow as any)?.datos_adicionales) ?? {};
        const rutas: string[] = Array.isArray(da.video_rutas) ? da.video_rutas : (da.video_ruta ? [da.video_ruta] : []);
        rutas.push(ruta);
        await supabase.from("evidencias")
          .update({ datos_adicionales: { ...da, video_rutas: rutas, duracion_seg: duracionTotalRef.current }, actualizado_en: new Date().toISOString() })
          .eq("id", evidenciaId);
        await supabase.from("cadena_custodia").insert({
          evidencia_id: evidenciaId,
          tipo_evento: "recoleccion",
          responsable: "despacho",
          ubicacion: "Almacenamiento digital (bucket privado 'videos')",
          notas: `Segmento adicional (parte ${rutas.length}) de la transmisión ${txFolio}.`,
        });
        await supabase.from("transmisiones")
          .update({ duracion_seg: duracionTotalRef.current, actualizado_en: new Date().toISOString() })
          .eq("id", transmisionId);
      }
    }

    // #2 Elige un único grabador entre los visores presentes (el de menor joinedAt).
    function recomputarLider() {
      try {
        const state = canal.presenceState() as Record<string, any[]>;
        const visores = Object.values(state).flat().filter((m: any) => m?.rol === "visor");
        if (!visores.length) return;
        visores.sort((a: any, b: any) => (a.joinedAt - b.joinedAt) || (a.selfId < b.selfId ? -1 : 1));
        const liderId = visores[0].selfId;
        const eraLider = esLiderRef.current;
        esLiderRef.current = liderId === selfId;
        if (!eraLider && esLiderRef.current) quizaGrabar(); // tomó el relevo de grabación
      } catch { /* ignore */ }
    }

    async function manejarOferta(payload: any) {
      if (!pc || cancelado) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(payload));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        canal.send({ type: "broadcast", event: "answer", payload: pc.localDescription });
      } catch {
        setEstado("error");
      }
    }

    pc = new RTCPeerConnection({ iceServers: iceServers() });
    pc.ontrack = (e) => {
      if (videoRef.current && e.streams[0]) {
        videoRef.current.srcObject = e.streams[0];
        streamRef.current = e.streams[0];
        setEstado("en_vivo");
        quizaGrabar(); // graba solo si este visor es el líder
        setTimeout(() => capturarPoster(), 2500);
      }
    };
    pc.onicecandidate = (e) => {
      if (e.candidate) canal.send({ type: "broadcast", event: "ice", payload: { from: "web", candidate: e.candidate } });
    };
    pc.onconnectionstatechange = () => {
      if (pc && (pc.connectionState === "failed" || pc.connectionState === "disconnected")) {
        setEstado((s) => (s === "finalizada" ? s : "error"));
        finalizar();
      }
    };

    canal.on("broadcast", { event: "offer" }, ({ payload }) => manejarOferta(payload));
    canal.on("broadcast", { event: "ice" }, ({ payload }: any) => {
      if (payload?.from === "movil" && payload.candidate && pc) {
        pc.addIceCandidate(new RTCIceCandidate(payload.candidate)).catch(() => {});
      }
    });
    canal.on("broadcast", { event: "end" }, () => { setEstado("finalizada"); finalizar(); });
    canal.on("presence", { event: "sync" }, () => recomputarLider());
    canal.on("presence", { event: "join" }, () => recomputarLider());
    canal.on("presence", { event: "leave" }, () => recomputarLider());

    canal.subscribe(async (s) => {
      if (s === "SUBSCRIBED") {
        await canal.track({ rol: "visor", selfId, joinedAt });
        canal.send({ type: "broadcast", event: "viewer-ready", payload: {} });
      }
    });

    return () => {
      cancelado = true;
      finalizar(); // intenta cerrar y guardar al cerrar el visor
      try { pc?.close(); } catch { /* ignore */ }
      try { supabase.removeChannel(canal); } catch { /* ignore */ }
    };
  }, [transmisionId]);

  const gLabel: Record<string, string> = {
    inactiva: "", grabando: "⚫ Grabando", guardando: "Guardando grabación…",
    guardada: "✔ Grabación guardada como evidencia", error: "No se pudo guardar la grabación",
  };

  return (
    <div className="visor-tx">
      <div className="visor-tx-head">
        <span className={`visor-tx-badge ${estado}`}>
          {estado === "en_vivo" ? "● EN VIVO" : estado === "conectando" ? "Conectando…" : estado === "finalizada" ? "Finalizada" : "Sin señal"}
        </span>
        {grabacion !== "inactiva" && <span className={`visor-tx-rec ${grabacion}`}>{gLabel[grabacion]}</span>}
      </div>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        controls
        style={{ width: "100%", borderRadius: 8, background: "#000", aspectRatio: "16 / 9" }}
      />
      {estado === "conectando" && <p className="dash-sub">Esperando la cámara del oficial…</p>}
      {estado === "error" && <p style={{ color: "#b00020", fontSize: 13 }}>No se pudo conectar el video (revisa el TURN/red del oficial).</p>}
      {estado === "finalizada" && <p className="dash-sub">El oficial finalizó la transmisión.</p>}
    </div>
  );
}
