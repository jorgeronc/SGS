# SGS para Centros de Monitoreo C4 / C5 — Módulos y Funciones

**Sistema de Gestión de Seguridad — Edición Institucional**
Plataforma para **centros de monitoreo** (tipo **C5 estatal** / **C4 municipal**) que gestionan la seguridad de **sus propias instalaciones**.
Inventario funcional por área. Web (Central de Operaciones) + App móvil (elemento/supervisor en campo).

Documento de referencia · **Versión 1.0 · Diciembre 2026**

---

> **Alcance de esta edición.** Incluye solo los módulos de **gestión de la seguridad de instalaciones**.
> **No incluye** (por no aplicar a este sector): Copiloto IA, Seguridad Logística / custodia de carga,
> control de accesos CEDIS (andenes/transportistas), gestión de contratos/clientes e Índice de Cumplimiento/SLA.
> Cada centro es **una instalación (el centro)** con **usuarios de consola** y **guardias/elementos ilimitados** en campo.

## Índice de áreas

1. Panel de Información
2. Central de Operaciones
3. Vigilancia en instalaciones
4. Control de Acceso
5. Recursos y personal
6. App móvil (elemento y supervisor)
7. Administración y seguridad de la plataforma
8. Transversales (aplican a todo el sistema)

---

## 1. Panel de Información

| Módulo | Funciones |
|---|---|
| **Panel Operativo** | Tablero con el pulso diario del centro: indicadores clave, actividad reciente y accesos rápidos. Se refresca al volver a la pestaña. |
| **Tablero de supervisores** | Tablero por supervisor y fecha: instalaciones asignadas, % de instalaciones visitadas (GPS dentro de geocerca), brechas de relevo y cumplimiento de rondines. Para coordinador/administrador/operador. |

![Panel Operativo — pulso diario del centro y tablero de supervisores](assets/modulos-c5/placeholder.png){width=15cm}

## 2. Central de Operaciones

| Módulo | Funciones |
|---|---|
| **Central / Despacho (CAD)** | Recepción y atención de incidencias/llamadas, despacho de unidades, estados y línea de tiempo en vivo (Realtime). Vista imprimible. |
| **Mapa Operativo** | Mapa en vivo multicapa: elementos (con estatus en posición/rondín/pausa), instalaciones, puntos de control, incidencias y cámaras. |
| **Videovigilancia** | Consola (doble vista, árbol por instalación, arrastrar y soltar, eventos y salud), muro en vivo (hasta 24 cámaras) e inspector por cámara: snapshot→evidencia y crear incidente. Lista para **integrar VMS** (ISS SecurOS disponible). |
| **Chats** | Canales de conversación con adjuntos; lista de integrantes; canales automáticos de relevo. Notificaciones push (incl. mensajes de sistema) e indicador de no leídos. |
| **Directorio de autoridades** | Contactos de autoridades y emergencias por jurisdicción. |
| **Evidencias** | Repositorio de fotos/video con folio y cadena de custodia; origen (tarea, incidente, rondín, acceso). |
| **Alerta general** | Difusión de una alerta a toda la operación del centro. |

![Central de Operaciones — Despacho (CAD), Mapa Operativo y Videovigilancia](assets/modulos-c5/placeholder.png){width=15cm}

## 3. Vigilancia en instalaciones

| Módulo | Funciones |
|---|---|
| **Instalaciones (sitios/puestos)** | Alta de instalaciones y puestos, con geocerca (lat/lng + radio) y número de elementos. |
| **Puntos de control** | Puntos por instalación con QR/NFC o validación por geocerca; tipo (incluye caseta). |
| **Programar rondín** | Rondines programados por instalación, con repetición. |
| **Tareas** | Alta por **instalación** y opcionalmente por **elemento(s)** (uno/varios/todos); vigencia (fin auto +30 min, editable); **repetición** (una vez / diaria / días de semana / por turno) como plantilla que genera instancias; lugar en mapa; fotos de instrucción. Detalle con Editar/Guardar; estatus unificado enterado/atendiendo/completada; evidencia del elemento (foto/bodycam, no borrable). Lista agrupable y filtro de plantillas. |
| **Bitácora de seguridad (rondines)** | Registro de cada lectura de punto: GPS dentro/fuera de rango, novedad y trayecto; sesiones de rondín automáticas por geocerca con playback. |
| **Supervisión de rondines** | Seguimiento por elemento o por instalación, en vivo y por fecha; mapa + línea de tiempo; tareas completadas del elemento en el día. |
| **Rol de turnos** | Cabecera (fecha, tipo de turno con horario, coordinador) + elementos por instalación + supervisor por instalación. Vista (roster agrupado por instalación) y edición con **arrastrar y soltar** desde panel de **Disponibles** (filtrado por **anti-fatiga**). **Relevo forzado** con motivo (coordinador/admin). Copiar turno. Activar borrador. |

**Relevo automático (barrido):** proceso que cada pocos minutos detecta posiciones sin cobertura (turno vigente con elementos asignados, pero ninguno en línea dentro de la geocerca pasado el margen) y abre un chat con central + coordinador + supervisor (con push), indicando instalación, turno, fecha y hora de cambio; se cierra solo al restablecerse la cobertura.

![Vigilancia en instalaciones — rol de turnos, rondines y supervisión](assets/modulos-c5/placeholder.png){width=15cm}

## 4. Control de Acceso

| Módulo | Funciones |
|---|---|
| **Bitácora de accesos** | Entradas/salidas de personas y vehículos a las instalaciones; un acceso rechazado genera incidente. Vista imprimible. |
| **Citas de visitantes** | Agenda de visitas por instalación; el elemento elige instalación, fecha/hora y **quién solicita**; genera un **enlace de un solo uso** (Copiar/WhatsApp). El visitante autoregistra datos y vehículo; el link se destruye al enviar. Detalle con el link reeditable; botón **Emitir credencial de visitante** que prellena el alta por folio. |
| **Credenciales** | Emisión por tipo (Empleado/Guardia/Visitante/Servicio) con QR/NFC/temporal, foto y acceso por instalaciones/zonas; **QR de visitante válido 12 h** desde emisión. Plantillas de impresión por tipo. Vista/impresión CR80. |
| **Zonas de control** | Zonas dentro de cada instalación, **restringidas por horario**; definen a qué áreas da acceso cada credencial. |

![Control de Acceso — bitácora de accesos, credenciales y zonas de control](assets/modulos-c5/placeholder.png){width=15cm}

## 5. Recursos y personal

| Módulo | Funciones |
|---|---|
| **Guardias / elementos** | Alta de personal (persona + datos laborales, categoría, placa); vínculo cuenta↔elemento para la app móvil. |
| **Catálogos de recursos** | Unidades/patrullas, **armamento**, equipos de **comunicación** (radios), **smartphones-bodycam** (dispositivo) y **otros equipos**; cada recurso con folio, estatus y **cadena de resguardo**. |
| **Auditoría (bitácora)** | Registro inmutable de altas, cambios (antes/después completos), cancelaciones y consultas; filtros por fecha/acción/módulo/usuario; **descarga CSV/Excel solo administrador**. Retención configurable. |

![Recursos y personal — guardias/elementos y catálogos de recursos](assets/modulos-c5/placeholder.png){width=15cm}

## 6. App móvil (elemento y supervisor)

| Función | Detalle |
|---|---|
| **Inicio / Mi turno** | Resuelve el elemento por la cuenta; muestra instalación asignada y turno vigente (fecha local + ventana real, soporta cruce de medianoche). |
| **Rondín** | Lectura de puntos por QR/NFC o por geocerca; novedad; funciona **offline** (se sube al reconectar). |
| **Tareas** | "Mis tareas" (enterado/atendiendo/completada) + **foto o bodycam** como evidencia; pestaña "De mis elementos" para supervisores (tareas de sus instalaciones, todos los estatus). |
| **Control de acceso (caseta)** | Escaneo de credencial/QR; valida vigencia (visitante 12 h → "código inválido"); registro de visitante. |
| **Incidentes** | Levantar incidente con foto/ubicación; "Mis incidentes" y, para supervisor, los de sus instalaciones del turno activo. |
| **Supervisión** | Por elemento o por instalación: GPS/estatus, rondines del día y tareas completadas. |
| **Bodycam** | Grabación HD local por segmentos (servicio en primer plano), transmisión en vivo (WebRTC) y evidencia ligada al origen (incidente/tarea/acceso). |
| **Chat** | Canales con no leídos y push (incl. avisos de relevo). |
| **Gate de sesión** | El elemento/supervisor solo entra con un turno que cubra la hora; la sesión se cierra al terminar el turno. |

![App móvil del elemento — turno, rondín, incidentes y bodycam](assets/modulos-c5/placeholder.png){width=15cm}

## 7. Administración y seguridad de la plataforma

| Módulo | Funciones |
|---|---|
| **Usuarios y roles (RBAC)** | Alta de usuarios de consola y **roles restringidos por módulo** (cada rol ve y usa solo los módulos autorizados); vínculo usuario↔elemento; catálogos. |
| **Parámetros** | Rastreo GPS (intervalo, ventana "en línea", margen de geocerca), **días de retención de bitácora** y personalización del menú por cuenta. |
| **Datos del centro** | Datos de la dependencia y jurisdicción (rige la búsqueda de domicilios). |
| **Versión del sistema** | Información de versión. |

## 8. Transversales (aplican a todo el sistema)

- **WORM / trazabilidad:** nada se borra; se cancela con motivo. Folios automáticos por módulo. Bitácora de auditoría en cada tabla núcleo.
- **RLS y roles:** permisos por rol (guardia/elemento, supervisor, operador, coordinador, administrador) con **módulos restringidos por rol**. La web exige **2FA (aal2)**.
- **Realtime:** CAD, mapa, chat y estados en vivo.
- **Notificaciones push (Expo/FCM):** tareas, despachos y chat (incl. sistema/relevo).
- **Anti-fatiga:** límite de turnos encadenados con override auditado.
- **Sin datos móviles:** captura por WiFi sin SIM y envío diferido al reconectar.
- **Entrega flexible:** nube gestionada **o On-Premise** en la infraestructura del centro (soberanía de datos / licitación).

---

### Opcionales (disponibles, fuera del paquete base C5)

- **Horas trabajadas** (reporte por periodo e instalación/área, exporta CSV/Excel).

### Fuera de alcance (no aplica a C4/C5)

Copiloto IA · Seguridad Logística (custodia de carga) · Control de accesos CEDIS (andenes/transportistas) · Gestión de contratos y clientes · Índice de Cumplimiento / Metas de SLA / Reporte mensual SLA.

---

*SGS — Edición Institucional C4 / C5 · Módulos y Funciones · v1.0 · Diciembre 2026*
