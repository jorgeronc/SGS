"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

interface Grab {
  id: string;
  folio: string | null;
  video_ruta: string;
  duracion_seg: number | null;
  iniciado_en: string;
  evidencia?: { fotografias: unknown; datos_adicionales: unknown } | null;
  urls?: (string | null)[]; // una URL firmada por cada parte (segmento)
  poster?: string | null;
}

function mmss(s: number | null): string {
  if (!s) return "—";
  const m = Math.floor(s / 60);
  return `${m}:${(s % 60).toString().padStart(2, "0")}`;
}

// Reproductor de las grabaciones (bodycam) de una llamada. El bucket es privado,
// así que se resuelve una URL firmada por cada video. Una grabación puede tener
// VARIAS partes (segmentos de ~45 MB): las rutas viven en la evidencia ligada
// (datos_adicionales.video_rutas); se reproducen todas, con fallback a video_ruta.
export default function GrabacionesTransmision({ llamadaId }: { llamadaId: string }) {
  const [grabs, setGrabs] = useState<Grab[]>([]);

  const cargar = useCallback(async () => {
    const { data } = await supabase
      .from("transmisiones")
      .select("id, folio, video_ruta, duracion_seg, iniciado_en, evidencia:evidencias(fotografias, datos_adicionales)")
      .eq("llamada_id", llamadaId)
      .eq("estatus", "activo")
      .not("video_ruta", "is", null)
      .order("iniciado_en", { ascending: false });
    const filas = ((data as any[]) ?? []) as Grab[];
    const conUrl = await Promise.all(
      filas.map(async (g) => {
        const da = (g.evidencia?.datos_adicionales ?? {}) as any;
        const rutas: string[] = (Array.isArray(da.video_rutas) && da.video_rutas.length
          ? da.video_rutas
          : [g.video_ruta]).filter((r: string, i: number, a: string[]) => r && a.indexOf(r) === i);
        const urls = await Promise.all(
          rutas.map(async (r) => {
            const { data: s } = await supabase.storage.from("videos").createSignedUrl(r, 3600);
            return s?.signedUrl ?? null;
          })
        );
        const fp = Array.isArray(g.evidencia?.fotografias) ? (g.evidencia!.fotografias as string[])[0] : null;
        const poster = fp ? supabase.storage.from("fotos").getPublicUrl(fp).data.publicUrl : null;
        return { ...g, urls, poster };
      })
    );
    setGrabs(conUrl);
  }, [llamadaId]);

  // Se recarga en tiempo real: cuando termina la transmisión y se guarda su video
  // (update de transmisiones.video_ruta) aparece aquí sin recargar la página.
  useEffect(() => {
    cargar();
    const canal = supabase
      .channel(`grab-tx:${llamadaId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "transmisiones", filter: `llamada_id=eq.${llamadaId}` }, () => cargar())
      .subscribe();
    const alFoco = () => cargar();
    window.addEventListener("focus", alFoco);
    document.addEventListener("visibilitychange", alFoco);
    return () => {
      supabase.removeChannel(canal);
      window.removeEventListener("focus", alFoco);
      document.removeEventListener("visibilitychange", alFoco);
    };
  }, [cargar, llamadaId]);

  if (grabs.length === 0) return null;

  return (
    <section style={{ marginTop: 16 }}>
      <h3>🎥 Grabaciones de la transmisión ({grabs.length})</h3>
      {grabs.map((g) => {
        const urls = g.urls ?? [];
        const varias = urls.length > 1;
        return (
          <div key={g.id} className="card" style={{ padding: 12, marginBottom: 12 }}>
            <p className="dash-sub" style={{ marginBottom: 8 }}>
              {g.folio ?? "TX"} · {new Date(g.iniciado_en).toLocaleString()} · duración {mmss(g.duracion_seg)}
              {varias ? ` · ${urls.length} partes` : ""} · evidencia con cadena de custodia
            </p>
            {urls.length === 0 ? (
              <p style={{ color: "#b00020", fontSize: 13 }}>No se pudo generar el enlace del video.</p>
            ) : (
              urls.map((u, i) => (
                <div key={i} style={{ marginBottom: varias ? 10 : 0 }}>
                  {varias && <p className="dash-sub" style={{ marginBottom: 4 }}>Parte {i + 1} de {urls.length}</p>}
                  {u ? (
                    <video src={u} poster={i === 0 ? (g.poster ?? undefined) : undefined} controls style={{ width: "100%", borderRadius: 8, background: "#000", aspectRatio: "16 / 9" }} />
                  ) : (
                    <p style={{ color: "#b00020", fontSize: 13 }}>No se pudo generar el enlace de la parte {i + 1}.</p>
                  )}
                </div>
              ))
            )}
          </div>
        );
      })}
    </section>
  );
}
