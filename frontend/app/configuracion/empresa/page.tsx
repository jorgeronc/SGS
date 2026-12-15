"use client";

import ParametrosPanel from "../ParametrosPanel";

// Configuración → Mi empresa: datos de la corporación, jurisdicción y contacto.
export default function MiEmpresaPage() {
  return (
    <main className="contenedor">
      <ParametrosPanel seccion="empresa" />
    </main>
  );
}
