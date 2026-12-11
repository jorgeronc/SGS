"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Enlace "← Volver" al listado del módulo. Por defecto deriva el destino quitando
// el último segmento de la ruta (p. ej. /armamento/<id> → /armamento). Se puede
// forzar con `href` y cambiar el texto con `label`.
export default function VolverModulo({ href, label = "Volver" }: { href?: string; label?: string }) {
  const pathname = usePathname() || "/";
  const destino = href ?? (pathname.replace(/\/[^/]+\/?$/, "") || "/");
  return (
    <Link
      href={destino}
      className="dash-sub"
      style={{ display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none", marginBottom: 10, fontWeight: 600 }}
    >
      ← {label}
    </Link>
  );
}
