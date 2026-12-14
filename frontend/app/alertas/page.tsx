import { redirect } from "next/navigation";

// Módulo "Alerta general" DESHABILITADO: nunca fue parte de la oferta de SGS
// (es una función heredada del sistema policial: poner en alerta a todos los
// oficiales en turno sobre una persona/vehículo). Se retira del menú (AppShell)
// y la ruta redirige a inicio para que no sea accesible ni por URL directa.
// La tabla de datos (mig. 0090_alerta_general) se deja INTACTA, siguiendo el
// patrón de módulos "dormidos" del repo.
//
// Para reactivarlo: revertir este commit (restaura el page.tsx original con la
// pantalla completa) y volver a agregar la entrada del menú en AppShell.
export default function AlertaGeneralDeshabilitado() {
  redirect("/");
}
