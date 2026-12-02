"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

// Reproductor del video de una evidencia de bodycam. Las rutas viven en el bucket
// privado 'videos', así que se resuelven URLs firmadas.
// Una grabación puede tener VARIAS partes (segmentos de ~45 MB): se reciben en
// `rutas` y se reproduce una tras otra (`ruta` es el fallback de una sola parte).
// Si la evidencia todavía NO tiene miniatura (fotografias), captura un cuadro de
// la primera parte y lo sube al bucket público 'fotos'.
export default function VideoEvidencia({
  ruta,
  rutas,
  duracion,
  poster,
  evidenciaId,
  yaTienePoster,
}: {
  ruta?: string | null;
  rutas?: string[] | null;
  duracion?: number | null;
  poster?: string | null;
  evidenciaId?: string;
  yaTienePoster?: boolean;
}) {
  // Lista de partes (sin vacíos ni duplicados); fallback a la ruta única.
  const lista = (Array.isArray(rutas) && rutas.length ? rutas : (ruta ? [ruta] : []))
    .filter((r, i, a) => r && a.indexOf(r) === i) as string[];

  const [urls, setUrls] = useState<(string | null)[]>([]);
  const [error, setError] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const capturado = useRef(false);

  useEffect(() => {
    if (!lista.length) { setError(true); return; }
    (async () => {
      const res = await Promise.all(
        lista.map(async (r) => {
          const { data } = await supabase.storage.from("videos").createSignedUrl(r, 3600);
          return data?.signedUrl ?? null;
        })
      );
      setUrls(res);
      if (res.every((u) => u === null)) setError(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lista.join("|")]);

  // Al cargar la primera parte, salta a ~1 s para capturar un cuadro representativo.
  function alCargar() {
    if (capturado.current || yaTienePoster || !evidenciaId) return;
    const v = videoRef.current;
    if (!v) return;
    try { v.currentTime = Math.min(1, (v.duration || 2) * 0.1); } catch { /* ignore */ }
  }

  async function alPosicionar() {
    if (capturado.current || yaTienePoster || !evidenciaId) return;
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    capturado.current = true;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = v.videoWidth;
      canvas.height = v.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      const blob: Blob | null = await new Promise((res) => canvas.toBlob((b) => res(b), "image/jpeg", 0.7));
      if (!blob) return;
      const posterPath = `evidencias/${evidenciaId}/poster_${Date.now()}.jpg`;
      const { error: ep } = await supabase.storage.from("fotos").upload(posterPath, blob, { contentType: "image/jpeg", upsert: false });
      if (!ep) {
        await supabase.from("evidencias").update({ fotografias: [posterPath], actualizado_en: new Date().toISOString() }).eq("id", evidenciaId);
      }
    } catch {
      // El cuadro puede quedar "tainted" (CORS) o fallar la subida; sin miniatura no es crítico.
    }
  }

  const varias = lista.length > 1;

  return (
    <section style={{ marginTop: 16 }}>
      <h3>🎥 Video (bodycam){varias ? ` · ${lista.length} partes` : ""}</h3>
      {duracion ? (
        <p className="dash-sub" style={{ marginBottom: 8 }}>Duración {Math.floor(duracion / 60)}:{(duracion % 60).toString().padStart(2, "0")}</p>
      ) : null}
      {error ? (
        <p style={{ color: "#b00020", fontSize: 13 }}>No se pudo generar el enlace del video.</p>
      ) : !urls.length ? (
        <p className="dash-sub">Cargando video…</p>
      ) : (
        lista.map((_, i) => (
          <div key={i} style={{ marginBottom: varias ? 14 : 0 }}>
            {varias && <p className="dash-sub" style={{ marginBottom: 4 }}>Parte {i + 1} de {lista.length}</p>}
            {urls[i] ? (
              <>
                <video
                  ref={i === 0 ? videoRef : undefined}
                  src={urls[i] as string}
                  poster={i === 0 ? (poster ?? undefined) : undefined}
                  crossOrigin="anonymous"
                  controls
                  onLoadedData={i === 0 ? alCargar : undefined}
                  onSeeked={i === 0 ? alPosicionar : undefined}
                  style={{ width: "100%", maxWidth: 640, borderRadius: 8, background: "#000", aspectRatio: "16 / 9" }}
                />
                <p className="dash-sub" style={{ marginTop: 6 }}>
                  <a href={urls[i] as string} download target="_blank" rel="noreferrer">Descargar{varias ? ` parte ${i + 1}` : ""}</a> · enlace temporal (1 h)
                </p>
              </>
            ) : (
              <p style={{ color: "#b00020", fontSize: 13 }}>No se pudo generar el enlace de la parte {i + 1}.</p>
            )}
          </div>
        ))
      )}
    </section>
  );
}
