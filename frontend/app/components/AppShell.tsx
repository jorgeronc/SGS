"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";

const PUBLICAS = ["/", "/login"];
// Rutas que se muestran a pantalla completa, sin el shell (menú/topbar), para
// abrirlas en una pestaña/monitor aparte (p. ej. el mapa de despacho).
const LIMPIAS: string[] = ["/monitoreo", "/cad/mapa"];
// El 2FA se resuelve completo en /login (código o registro). El resto de rutas
// exige nivel aal2; si no, se manda a /login (que retoma el segundo factor).
const SIN_2FA = ["/login"];
// Rutas con topbar de "consola": muestran título + fecha/hora (sin el buscador
// global ni los accesos rápidos, porque la consola tiene los suyos).
const TITULOS_TOP: Record<string, { titulo: string; subtitulo?: string }> = {
  "/cad": { titulo: "Central de Despacho — Incidentes" },
  "/vista-operativa": { titulo: "Vista Operativa — Seguridad Logística" },
  "/credenciales": { titulo: "Credenciales", subtitulo: "Emisión y control de credenciales de acceso (empleado, guardia, visitante, servicio)." },
  "/citas-visitantes": { titulo: "Citas de visitantes", subtitulo: "Preregistro y control de visitas por sitio; el visitante se autoregistra por enlace." },
  "/personas": { titulo: "Registro maestro", subtitulo: "Ficha única de cada persona (empleado, guardia, visitante, proveedor); base de credenciales, accesos y vínculos." },
  "/directorio": { titulo: "Directorio de autoridades", subtitulo: "Servicios de emergencia contactables (Protección Civil, Bomberos, ambulancias, policía…) para despachar desde un incidente." },
  "/empresas-seguridad": { titulo: "Empresas de seguridad (externas)", subtitulo: "Catálogo de empresas externas. Sus guardias se asignan a sitios y entran al rol de turnos de esos sitios." },
  "/mapa-operacional": { titulo: "Mapa Operativo" },
  "/videovigilancia": { titulo: "Videovigilancia", subtitulo: "Monitoreo en tiempo real." },
  "/chat": { titulo: "Chats", subtitulo: "Comunicación por canales." },
  "/sitios": { titulo: "Sitios", subtitulo: "Puestos de servicio (por cliente); ahí se asignan guardias y turnos." },
  "/puntos-control": { titulo: "Puntos de control", subtitulo: "Checkpoints por sitio; el guardia escanea su código en cada ronda." },
  "/rondines/programados": { titulo: "Programar rondín", subtitulo: "Fija la hora de inicio de las sesiones de rondín por sitio." },
  "/evidencias": { titulo: "Evidencias", subtitulo: "Inventario con cadena de custodia." },
  "/tareas": { titulo: "Tareas", subtitulo: "Tareas para los guardias: revisar áreas, verificar reportes, apoyos y novedades." },
  "/rondines": { titulo: "Bitácora de seguridad", subtitulo: "Pasos de los guardias por los puntos de control (guard tour)." },
  "/supervision": { titulo: "Supervisión de rondines", subtitulo: "En vivo, sesiones y recorrido por supervisor." },
  "/turnos": { titulo: "Rol de turnos", subtitulo: "Crea el turno con su supervisor; luego ábrelo para agregar los guardias y actívalo." },
  "/accesos": { titulo: "Bitácora de accesos", subtitulo: "Bitácora de entradas y salidas de personas por caseta." },
  "/citas": { titulo: "Citas CEDIS", subtitulo: "Agenda logística de CEDIS: camiones, operación y andén." },
  "/transportistas": { titulo: "Proveedores", subtitulo: "Empresas de transporte que operan citas y accesos de vehículos." },
  "/zonas": { titulo: "Zonas de control", subtitulo: "Zonas internas de cada sitio y quién puede entrar, con horario y vigencia." },
  "/logistica/inspecciones": { titulo: "Inspecciones", subtitulo: "Inspecciones de seguridad (checklist). Se registran en campo desde el móvil." },
  "/logistica/movimientos": { titulo: "Transportación", subtitulo: "Seguridad Logística — movimientos de carga (carretero / ferroviario / intermodal)." },
  "/logistica/activos": { titulo: "Activos de transporte", subtitulo: "Tractos, camiones, locomotoras y unidades de seguridad." },
  "/logistica/unidades-carga": { titulo: "Unidades de carga", subtitulo: "Remolques, cajas, contenedores, vagones, tolvas…" },
  "/logistica/sellos": { titulo: "Sellos", subtitulo: "Alta y estado de sellos; las validaciones se hacen en campo." },
  "/": { titulo: "Panel operativo", subtitulo: "Haz clic en cualquier tarjeta para abrir su módulo o registro." },
  "/copiloto": { titulo: "Copiloto IA", subtitulo: "Consulta transversal sobre todos los expedientes; cada respuesta cita el folio de sus fuentes." },
  "/cumplimiento": { titulo: "Cumplimiento SLA", subtitulo: "Tablero directivo del índice de cumplimiento y las metas de servicio del periodo." },
  "/contratos/tablero": { titulo: "Tablero de contratos", subtitulo: "Vigencia, vencimientos y cumplimiento (SLA del mes) por contrato." },
  "/contratos": { titulo: "Contratos", subtitulo: "Contrato → Servicios → Operación → SLA. El contrato determina qué operación debe existir para cada cliente." },
  "/supervisores": { titulo: "Supervisores", subtitulo: "Desempeño por supervisor: sitios visitados, brechas de relevo y cumplimiento de rondines." },
  "/personal": { titulo: "Guardias", subtitulo: "Guardias de seguridad (ligado a Personas)." },
  "/patrullas": { titulo: "Unidades", subtitulo: "Flota de unidades (autos, motos, bicicletas) con estatus operativo." },
  "/clientes": { titulo: "Clientes", subtitulo: "Empresas / personas que contratan el servicio de seguridad." },
  "/sla": { titulo: "Metas de SLA", subtitulo: "Catálogo de metas: elige cuáles aplican por cliente y su valor. Alimentan el Índice de Seguridad y el reporte mensual." },
  "/armamento": { titulo: "Armamento", subtitulo: "Armas cortas, largas y equipo menos letal." },
  "/comunicacion": { titulo: "Comunicación", subtitulo: "Radios, celulares y equipo de enlace." },
  "/bodycams": { titulo: "Smartphones", subtitulo: "Cámaras corporales / smartphones asignados a elementos." },
  "/otros": { titulo: "Otros equipos", subtitulo: "Drones, robots y equipo especial." },
  "/bitacora": { titulo: "Auditoría", subtitulo: "Registro inmutable de todas las acciones del sistema. Solo visible para supervisor/administrador." },
  "/reporte-operativo": { titulo: "Reporte de operación", subtitulo: "Resumen operativo por periodo; listo para imprimir / PDF." },
  "/reporte-horas": { titulo: "Horas trabajadas", subtitulo: "Horas normales y extra por guardia y periodo. Listo para entregar al cliente." },
  "/reporte-sla": { titulo: "Reporte mensual", subtitulo: "Índice de seguridad y SLA del periodo, listo para entregar al cliente." },
  "/admin": { titulo: "Gestión del sistema", subtitulo: "Usuarios, roles y administración del sistema." },
  "/configuracion/parametros": { titulo: "Parámetros", subtitulo: "Ajustes del sistema y personalización del menú." },
  "/configuracion/empresa": { titulo: "Mi empresa", subtitulo: "Datos de la corporación / empresa." },
  "/configuracion/version": { titulo: "Versión del sistema", subtitulo: "Información de la versión instalada." },
};

// Módulos que NO se pueden ocultar (para no dejar al usuario sin forma de volver a
// mostrar los demás): inicio y la propia Configuración.
export const SIEMPRE_VISIBLE = ["/", "/admin", "/configuracion", "/configuracion/parametros", "/configuracion/empresa", "/configuracion/version"];

export const GRUPOS: { grupo: string; items: { href: string; label: string; ico: string; nueva?: boolean }[] }[] = [
  {
    grupo: "Panel de Información",
    items: [
      { href: "/", label: "Panel Operativo", ico: "📊" },
      { href: "/copiloto", label: "Copiloto IA", ico: "🤖" },
      { href: "/cumplimiento", label: "Cumplimiento SLA", ico: "📈" },
      { href: "/contratos/tablero", label: "Tablero de contratos", ico: "📑" },
      { href: "/supervisores", label: "Supervisores", ico: "🧑‍✈️" },
    ],
  },
  {
    grupo: "Central de Operaciones",
    items: [
      { href: "/cad", label: "Central / Despacho", ico: "🎧" },
      { href: "/mapa-operacional", label: "Mapa Operativo", ico: "🗺" },
      { href: "/videovigilancia", label: "Videovigilancia", ico: "📹" },
      { href: "/chat", label: "Chats", ico: "💬" },
      { href: "/directorio", label: "Directorio de autoridades", ico: "📇" },
      { href: "/evidencias", label: "Evidencias", ico: "📎" },
    ],
  },
  {
    grupo: "Vigilancia en sitio",
    items: [
      { href: "/sitios", label: "Sitios", ico: "📍" },
      { href: "/puntos-control", label: "Puntos de control", ico: "🚩" },
      { href: "/rondines/programados", label: "Programar rondín", ico: "🗓" },
      { href: "/tareas", label: "Tareas", ico: "✔" },
      { href: "/rondines", label: "Bitácora de seguridad", ico: "🔁" },
      { href: "/supervision", label: "Supervisión rondines", ico: "🛰" },
      { href: "/turnos", label: "Rol de turnos", ico: "🗂" },
    ],
  },
  {
    grupo: "Control de Acceso",
    items: [
      { href: "/accesos", label: "Bitácora de accesos", ico: "🚧" },
      { href: "/citas", label: "Citas CEDIS", ico: "📅" },
      { href: "/citas-visitantes", label: "Citas visitantes", ico: "🧑‍💼" },
      { href: "/credenciales", label: "Credenciales", ico: "🎫" },
      { href: "/transportistas", label: "Proveedores", ico: "🚚" },
      { href: "/zonas", label: "Zonas de control", ico: "🚷" },
    ],
  },
  {
    grupo: "Seguridad logística",
    items: [
      { href: "/vista-operativa", label: "Vista operativa", ico: "🧭" },
      { href: "/logistica/inspecciones", label: "Inspecciones", ico: "🔎" },
      { href: "/logistica/movimientos", label: "Transportación", ico: "🚛" },
      { href: "/logistica/activos", label: "Activos de transporte", ico: "🚆" },
      { href: "/logistica/unidades-carga", label: "Unidades de carga", ico: "📦" },
      { href: "/logistica/sellos", label: "Sellos", ico: "🔒" },
    ],
  },
  {
    grupo: "Administración",
    items: [
      { href: "/clientes", label: "Clientes", ico: "🏢" },
      { href: "/contratos", label: "Contratos", ico: "📑" },
      { href: "/sla", label: "Metas de SLA", ico: "🎯" },
      { href: "/personal", label: "Guardias", ico: "★" },
      { href: "/empresas-seguridad", label: "Empresas de seguridad", ico: "🏢" },
      { href: "/patrullas", label: "Unidades", ico: "▣" },
      { href: "/armamento", label: "Armamento", ico: "⚔" },
      { href: "/comunicacion", label: "Comunicación", ico: "📻" },
      { href: "/bodycams", label: "Smartphones", ico: "📱" },
      { href: "/otros", label: "Otros equipos", ico: "🧰" },
      { href: "/bitacora", label: "Auditoría", ico: "📋" },
    ],
  },
  {
    grupo: "Reportes",
    items: [
      { href: "/reporte-operativo", label: "Reporte de operación", ico: "🧾" },
      { href: "/reporte-horas", label: "Horas trabajadas", ico: "⏱" },
      { href: "/reporte-sla", label: "Reporte mensual", ico: "📄" },
    ],
  },
  {
    grupo: "Configuración",
    items: [
      { href: "/admin", label: "Gestión del sistema", ico: "🛠" },
      { href: "/configuracion/parametros", label: "Parámetros", ico: "⚙" },
      { href: "/configuracion/empresa", label: "Mi empresa", ico: "🏛" },
      { href: "/configuracion/version", label: "Versión del sistema", ico: "ℹ" },
    ],
  },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [cargando, setCargando] = useState(true);
  const [colapsado, setColapsado] = useState(false);
  const [q, setQ] = useState("");
  const [chatNuevos, setChatNuevos] = useState(0);
  const [ahora, setAhora] = useState<Date | null>(null);
  const [oculto, setOculto] = useState<string[]>([]); // módulos que el usuario ocultó (por cuenta)
  const [rol, setRol] = useState<string>("");
  // permisos: null = aún cargando (no asumir nada); {all} = admin/sin restricción;
  // {mods} = solo esos módulos. Mientras carga NO se muestra el menú (evita el
  // parpadeo en el que se veía todo antes de resolver el rol).
  const [permisos, setPermisos] = useState<{ all: boolean; mods: string[] } | null>(null);
  // 2FA: null = verificando, true = aal2 confirmado, false = aún en aal1. Hasta que
  // sea true NO se pinta el shell/menú (no exponer nada antes de completar el 2FA).
  const [mfaOk, setMfaOk] = useState<boolean | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => { const t = setInterval(() => setAhora(new Date()), 1000); setAhora(new Date()); return () => clearInterval(t); }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setCargando(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  // Preferencia de módulos ocultos (por cuenta). Se relee al navegar para reflejar
  // cambios guardados en Configuración sin recargar toda la app.
  useEffect(() => {
    if (!session) { setOculto([]); setRol(""); setPermisos(null); return; }
    (async () => {
      const { data: perf } = await supabase.from("usuarios_perfil").select("menu_oculto, rol").eq("id", session.user.id).maybeSingle();
      setOculto(Array.isArray((perf as any)?.menu_oculto) ? (perf as any).menu_oculto : []);
      const r = (perf as any)?.rol ?? "";
      setRol(r);
      // administrador → sin restricción. Otros roles → matriz del catálogo (0131).
      if (!r || r === "administrador") { setPermisos({ all: true, mods: [] }); return; }
      const { data: rr, error } = await supabase.from("roles").select("modulos").eq("clave", r).maybeSingle();
      // modulos null en BD (roles de sistema/legados) = sin restricción; array = restringido.
      // Si el catálogo aún no existe (error), fallback seguro = sin restricción.
      if (error) { setPermisos({ all: true, mods: [] }); return; }
      const mods = (rr as any)?.modulos;
      setPermisos(Array.isArray(mods) ? { all: false, mods } : { all: true, mods: [] });
    })();
  }, [session, pathname]);

  useEffect(() => {
    if (!cargando && !session && !PUBLICAS.includes(pathname) && !pathname.startsWith("/visita/")) {
      router.replace("/login");
    }
  }, [cargando, session, pathname, router]);

  // Segundo factor OBLIGATORIO. Si hay sesión pero aún no se completó el 2FA
  // (nivel aal1), se envía a /login SIN cerrar sesión; ahí se retoma el paso del
  // código (o el registro la primera vez). Solo en aal2 se marca mfaOk y se permite
  // pintar el shell; mientras tanto el menú permanece oculto (no exponer nada antes
  // de terminar el segundo factor).
  useEffect(() => {
    if (cargando) return;
    if (!session) { setMfaOk(null); return; }
    if (SIN_2FA.includes(pathname)) return; // /login resuelve su propio 2FA
    let cancelado = false;
    supabase.auth.mfa.getAuthenticatorAssuranceLevel().then(({ data }) => {
      if (cancelado || !data) return;
      if (data.currentLevel === "aal2") {
        setMfaOk(true);
      } else {
        setMfaOk(false);
        router.replace("/login");
      }
    });
    return () => { cancelado = true; };
  }, [cargando, session, pathname, router]);

  // Guard de acceso por ROL: si el módulo de la ruta actual no está en los módulos
  // permitidos del rol, redirige a Inicio. Admin y roles sin restricción (modulos
  // null) pasan siempre. Inicio/Perfil/Buscar siempre permitidos.
  useEffect(() => {
    if (cargando || !session || !permisos || permisos.all) return;
    const SIEMPRE = ["/perfil", "/buscar"]; // Panel Operativo ('/') ahora es otorgable
    const modActual = GRUPOS.flatMap((g) => g.items.map((it) => it.href))
      .filter((h) => pathname === h || pathname.startsWith(h + "/"))
      .sort((a, b) => b.length - a.length)[0];
    const permitido = !modActual || SIEMPRE.includes(modActual) || permisos.mods.includes(modActual);
    if (!permitido) {
      // Aterriza en el primer módulo permitido; si no tiene ninguno, en Perfil.
      const destino = permisos.mods[0] ?? "/perfil";
      router.replace(pathname === destino ? "/perfil" : destino);
    }
  }, [cargando, session, permisos, pathname, router]);

  // Contador global de mensajes de chat no leídos, para avisar aunque el módulo
  // de chat no esté en primer plano. Se muestra solo fuera de /chat (dentro, el
  // propio módulo lleva los contadores por canal).
  useEffect(() => {
    if (!session) { setChatNuevos(0); return; }
    const uid = session.user.id;
    const refrescar = async () => {
      const { data } = await supabase.rpc("rpc_chat_no_leidos");
      setChatNuevos(((data as { n: number }[]) ?? []).reduce((a, r) => a + (r.n || 0), 0));
    };
    refrescar();
    const ch = supabase
      .channel("shell:chat")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_mensajes" }, (payload) => {
        if ((payload.new as { usuario_id?: string }).usuario_id !== uid) refrescar();
      })
      .subscribe();
    const onFocus = () => refrescar();
    window.addEventListener("focus", onFocus);
    return () => { supabase.removeChannel(ch); window.removeEventListener("focus", onFocus); };
  }, [session]);

  // Al navegar (p. ej. salir de /chat tras leer) se recalcula el contador.
  useEffect(() => {
    if (!session) return;
    supabase.rpc("rpc_chat_no_leidos").then(({ data }) =>
      setChatNuevos(((data as { n: number }[]) ?? []).reduce((a, r) => a + (r.n || 0), 0))
    );
  }, [pathname, session]);

  function buscar(e: React.FormEvent) {
    e.preventDefault();
    const t = q.trim();
    if (t.length < 2) return;
    router.push(`/buscar?q=${encodeURIComponent(t)}`);
  }

  async function salir() {
    await supabase.auth.signOut();
    router.replace("/");
  }

  // Marcador neutro mientras se resuelve el acceso (sin filtrar el shell ni el menú).
  const pantallaEspera = (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "var(--sc-content, #111827)", color: "var(--sc-text-soft, #9aa7b8)", fontSize: 14 }}>
      Verificando acceso…
    </div>
  );

  // Pantallas que manejan su propio flujo de acceso (p. ej. /login con el paso de
  // 2FA) se renderizan SIEMPRE limpias, sin shell ni menú, aunque ya exista una
  // sesión de primer factor (aal1): así el menú no aparece hasta completar el 2FA.
  if (SIN_2FA.includes(pathname)) {
    return <>{children}</>;
  }

  // Mientras se resuelve la sesión inicial en una ruta protegida, no pintar la
  // pantalla interna todavía (evita el parpadeo de contenido sin sesión).
  if (cargando && !PUBLICAS.includes(pathname)) {
    return pantallaEspera;
  }

  // Sin sesión (o pantallas públicas): render limpio, sin shell.
  if (!session) {
    return <>{children}</>;
  }

  // Rutas a pantalla completa (mapa de despacho, vistas de impresión de PDF).
  if (LIMPIAS.includes(pathname) || pathname.endsWith("/imprimir") || pathname.startsWith("/visita/")) {
    return <>{children}</>;
  }

  // Sesión presente pero el 2FA aún NO está confirmado como aal2 (verificando, o
  // aal1 en tránsito a /login): se oculta por completo el shell y el menú.
  if (mfaOk !== true) {
    return pantallaEspera;
  }

  const correo = session.user?.email ?? "";
  const iniciales = correo.slice(0, 2).toUpperCase();
  // Header de consola: match EXACTO primero; el detalle de CAD tiene título propio;
  // y por último match por PREFIJO para que las subrutas (p. ej. /credenciales/[id],
  // /credenciales/visitante, /citas-visitantes/[id]) hereden el header de consola de
  // su pantalla padre en vez de mostrar el header viejo (buscador + píldoras).
  const topPrefijo = Object.keys(TITULOS_TOP)
    .filter((k) => pathname.startsWith(k + "/"))
    .sort((a, b) => b.length - a.length)[0];
  const topInfo =
    TITULOS_TOP[pathname] ??
    (pathname.startsWith("/cad/") ? { titulo: "Central de Despacho — Detalle de incidente" } : undefined) ??
    (pathname.startsWith("/empresas-seguridad/") ? { titulo: "Empresa de seguridad externa", subtitulo: "Ficha de la empresa: datos regulatorios, sitios que cubre y guardias." } : undefined) ??
    (topPrefijo ? TITULOS_TOP[topPrefijo] : undefined);
  // Ítem activo = el href que es el PREFIJO MÁS LARGO de la ruta (así /rondines/sesiones
  // no marca también /rondines).
  const activoHref = GRUPOS.flatMap((g) => g.items.filter((it) => !it.nueva).map((it) => it.href))
    .filter((h) => pathname === h || pathname.startsWith(h + "/"))
    .sort((a, b) => b.length - a.length)[0] ?? null;

  // Módulos permitidos por rol (0131). Mientras carga (permisos null) NO se muestra
  // nada (evita el parpadeo de "ver todo"). Panel Operativo ('/') es otorgable.
  const SIEMPRE_ROL = ["/perfil", "/buscar"];
  const permiteRol = (href: string) => !!permisos && (permisos.all || SIEMPRE_ROL.includes(href) || permisos.mods.includes(href));

  // Menú = módulos permitidos por rol ∩ no ocultados por el usuario (los
  // SIEMPRE_VISIBLE ignoran el ocultar propio, pero igual respetan el rol).
  const gruposVisibles = GRUPOS
    .map((g) => ({ ...g, items: g.items.filter((it) => permiteRol(it.href) && (SIEMPRE_VISIBLE.includes(it.href) || !oculto.includes(it.href))) }))
    .filter((g) => g.items.length > 0);

  return (
    <div className={`shell${colapsado ? " collapsed" : ""}`}>
      <aside className="shell-side">
        <Link href="/" className="shell-brand">
          <img src="/escudo.png" alt="Logo" className="brand-escudo" />
          <span className="brand-name">Sistema de<br />Gestión de<br />Seguridad</span>
        </Link>
        <nav className="shell-nav">
          {gruposVisibles.map((g) => (
            <div key={g.grupo}>
              <div className="shell-group">{g.grupo}</div>
              {g.items.map((it) => (
                <Link
                  key={`${g.grupo}-${it.label}`}
                  href={it.href}
                  className={!it.nueva && it.href === activoHref ? "on" : ""}
                  target={it.nueva ? "_blank" : undefined}
                  rel={it.nueva ? "noopener noreferrer" : undefined}
                >
                  <span className="ico">{it.ico}</span>
                  <span>{it.label}</span>
                  {it.nueva && <span style={{ marginLeft: "auto", opacity: 0.6, fontSize: 12 }}>↗</span>}
                  {it.href === "/chat" && !pathname.startsWith("/chat") && chatNuevos > 0 && (
                    <span style={{ marginLeft: "auto", background: "#e11d48", color: "#fff", fontSize: 11, fontWeight: 800, borderRadius: 999, padding: "0 7px" }}>{chatNuevos}</span>
                  )}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <div className="shell-main">
        <header className="shell-top">
          <button className="shell-hamb" onClick={() => setColapsado((c) => !c)} title="Contraer menú">
            ☰
          </button>
          {topInfo ? (
            <>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.2 }}>{topInfo.titulo}</div>
                {topInfo.subtitulo && <div style={{ fontSize: 12, opacity: 0.7, lineHeight: 1.2 }}>{topInfo.subtitulo}</div>}
              </div>
              <div style={{ marginLeft: "auto", textAlign: "right", fontVariantNumeric: "tabular-nums", lineHeight: 1.15 }}>
                <div style={{ fontWeight: 700, fontSize: 15 }}>{ahora ? ahora.toLocaleTimeString() : "—"}</div>
                <div style={{ fontSize: 11.5, opacity: 0.7 }}>{ahora ? ahora.toLocaleDateString("es-MX", { weekday: "long", day: "2-digit", month: "long", year: "numeric" }) : ""}</div>
              </div>
              <div className="shell-user" style={{ marginLeft: 18 }}>
                <Link href="/perfil" className="shell-avatar" title="Mi cuenta · opciones">{iniciales}</Link>
                <button className="shell-salir" onClick={salir}>Salir</button>
              </div>
            </>
          ) : (
            <>
              <form className="shell-search" onSubmit={buscar}>
                <span className="mag">⌕</span>
                <input
                  type="search"
                  placeholder="Buscar persona, CURP, alias, placas, folio, dirección…"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </form>
              <div className="shell-quick">
                <Link href="/personas" className="qbtn2 primary">+ Persona</Link>
                <Link href="/evidencias" className="qbtn2">+ Evidencia</Link>
                <Link href="/tareas" className="qbtn2">+ Tarea</Link>
              </div>
              <div className="shell-user">
                <Link href="/perfil" className="shell-avatar" title="Mi cuenta · opciones">{iniciales}</Link>
                <button className="shell-salir" onClick={salir}>Salir</button>
              </div>
            </>
          )}
        </header>

        <main className="shell-content">{children}</main>
      </div>
    </div>
  );
}
