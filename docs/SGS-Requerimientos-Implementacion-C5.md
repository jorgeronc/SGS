# SGS — Requerimientos del Cliente para la Implementación (Edición C4/C5)

**Sistema de Gestión de Seguridad — Centro de Monitoreo C5 / C4**
Lo que **el cliente debe proporcionar** para instalar, poner a punto y arrancar SGS, por módulo.

Documento de referencia · **Versión 1.0 · Diciembre 2026**

> Propósito: lista de insumos y prerrequisitos a cargo del **cliente** para una implementación sin contratiempos. Complementa el *runbook* técnico (`SGS-OnPremise-Manual-Implementacion.md`) y el documento de arquitectura/seguridad (`SGS-OnPremise-Arquitectura-Seguridad.md`). Para el detalle funcional de cada módulo ver `SGS-Modulos-y-Funciones-C5.md`.

---

## 0. Responsabilidades (resumen)

| Proveedor (SGS / Consultech) | Cliente (C5/C4) |
|---|---|
| Software, migraciones y Edge Functions | Infraestructura, red, TLS y energía |
| Instalación, configuración y puesta a punto | Cuentas/llaves de servicios externos y VMS |
| Carga inicial asistida y capacitación | **Datos maestros** y **hardware** (cámaras, teléfonos, etiquetas, impresora) |
| Soporte y actualizaciones (AMS) | Personal del proyecto, accesos y validación/aceptación |

---

## 1. Infraestructura

**Según la modalidad elegida:**

### A. On-Premise (infraestructura del cliente)
- **Servidor(es)** Linux x86-64 (Ubuntu 22.04+/RHEL 9). Piso orientativo: **4 vCPU / 16 GB RAM / 100 GB SSD**; crecer según cámaras, usuarios y **retención de video**.
- **Docker Engine 24+ / Compose v2** (si Supabase autohospedado) o un **Postgres 15+** administrado por el cliente.
- **Almacenamiento** dimensionado para evidencias/video (bodycam, grabaciones). Es el principal factor de crecimiento → definir política de retención (p. ej. 90 días / 12 meses) y disco asociado.
- **Respaldo**: espacio y ventana para `pg_dump` + copia del almacenamiento de objetos.
- Energía/UPS y, si aplica, redundancia para operación 24/7.

### B. Nube gestionada (proyecto Supabase dedicado del cliente)
- Cuenta/proyecto Supabase bajo control del cliente (región/jurisdicción que exija).
- Alojamiento del frontend (p. ej. Vercel o contenedor Node 20 en su nube).

### Dimensionamiento del almacenamiento de video (bodycam + alertas)

El video de **bodycam** y de **alertas de pánico** es el principal factor de crecimiento del disco. Dimensionarlo correctamente evita quedarse sin espacio. *(La videovigilancia de cámaras fijas / VMS ISS es un almacenamiento **aparte y mucho mayor**, que vive **local** en el VMS del cliente, no en SGS.)*

**Tasas reales (del comportamiento del sistema):**

- **Bodycam (graba el teléfono):** 720p; cada archivo se corta a **~45 MB o 5 min** (lo que ocurra primero). Rinde **≈ 1.35–2.7 GB por hora grabada** (≈ 22–45 MB/min; varía por teléfono, no hay compresión fija).
- **Alerta de pánico (graba el navegador del despacho):** 720p, **tope 5 min**, **8–22 MB/min** → una alerta de 5 min ≈ **40–110 MB**.

**Fórmula de estimación:**

> **GB ≈ nº de equipos × horas grabadas al día × días × (1.35 a 2.7 GB/hora)**
>
> o, por video: **GB ≈ nº de videos × duración promedio (min) × (0.022 a 0.045 GB/min)**

**Ejemplo (90 días):** 5 teléfonos × 2 videos/turno × 2 turnos de 12 h = **20 videos/día → 1,800 videos** en 90 días. El peso total depende de la **duración promedio** de cada video:

| Duración prom. / video | Peso por video (bajo / alto) | **Total 1,800 videos (bajo / alto)** |
|---|---|---:|
| 5 min | 110 / 225 MB | **~200 / 405 GB** |
| 10 min | 220 / 450 MB | **~396 / 810 GB** |
| 15 min | 330 / 675 MB | **~594 GB / 1.2 TB** |
| 20 min | 440 / 900 MB | **~792 GB / 1.6 TB** |

**Recomendación de aprovisionamiento (retención 90 días):**

- **Caso típico** (clips ~10 min): **≈ 400–810 GB** → aprovisionar **~1 TB** con holgura.
- **Clips cortos** (~5 min / alertas): ~200–400 GB. **Clips largos** (~20 min): hasta ~1.6 TB.
- La **retención de 90 días** significa que ese volumen es el **acumulado en régimen** (lo que cumple 90 días se purga); dimensiona el disco para ese pico, no lo multipliques por más periodos.
- **Teléfonos:** con bloques de ~1 min, una grabación continua puede ocupar **>20 GB** en el equipo antes de descargarse; usa teléfonos con buen almacenamiento y descarga la bodycam con frecuencia.
- **Calibrar:** como el tamaño varía por equipo, conviene **medir los videos ya guardados** en el bucket `videos` (`bodycam_local/`, `transmisiones/`) para obtener los MB/hora reales de los teléfonos en uso y ajustar el disco.

---

## 2. Red, seguridad y certificados

- **Dominios internos** para web y backend (p. ej. `sgs.midependencia.gob.mx`, `api-sgs.midependencia.gob.mx`).
- **Certificados TLS** (CA interna o pública) para ambos dominios.
- **Reverse-proxy** (Nginx/IIS) o equivalente, y reglas de **firewall**.
- **Salida a internet (egress):** lista blanca por host para las funciones que lo requieren; en intranet aislada se usan alternativas self-host o se desactivan (ver *Topología de red* abajo).
- **Servidor de correo (SMTP)** interno si se habilitará recuperación/alta por correo.
- Directorio corporativo / **SSO** (si se desea integrar identidades — a evaluar).
- Requisitos de **auditoría y hardening** propios de la dependencia (para el equipo de TI).

### Topología de red (elegir una)

Caso típico de C5: el **servidor y la web de consola viven en la intranet**, sin acceso desde el exterior. Hay que definir cómo llega la **app móvil en campo** y cómo se alcanzan los **servicios de terceros**. Tres opciones:

- **Opción 1 — Intranet pura (aislada, sin internet).** Web y backend solo accesibles dentro de la red; la **app móvil funciona solo en WiFi interno** (no en campo con datos). Sin egress: **mapas con tiles self-host** (OSM/PMTiles), **sin notificaciones push**, **TURN con coturn interno** para video en vivo. ISS local. Máxima soberanía, menor movilidad.
- **Opción 2 — Intranet con endpoint de backend publicado (recomendada si hay guardias en campo).** La **web de consola permanece solo-intranet**; se publica hacia internet **únicamente el endpoint del backend/API** (reverse-proxy + TLS/WAF) para que la **app móvil llegue desde datos móviles**. Egress **controlado** (lista blanca) hacia los terceros que se usen. ISS local.
- **Opción 3 — App móvil por VPN (sin exponer el backend).** La app conecta **solo vía VPN** del cliente (perfil en el MDM). No se publica nada a internet; el egress a terceros se maneja por la salida controlada de la red. ISS local.

**Entrante vs. saliente (para el firewall):**

| Flujo | Quién / qué | Por qué | En intranet |
|---|---|---|---|
| **Entrante** (internet → servidor) | App móvil en campo → **API del backend** (Supabase/PostgREST/Realtime/Storage) | Que el guardia use la app fuera de la red | Solo con Opción 2 (endpoint publicado) o Opción 3 (VPN). La **web de consola NO se publica**. |
| **Saliente** (servidor/app → internet) | **LocationIQ** (mapas), **FCM/Expo** (push), **TURN** (video en vivo) | Funciones que dependen de terceros | Lista blanca por host, o self-host (OSM/PMTiles, coturn) / desactivar (push) |
| **Solo local** (sin internet) | **ISS SecurOS** (VMS), Postgres, web de consola, almacenamiento de evidencia/video | Viven en la red del cliente | Nunca salen a internet |

> **Decisión clave:** si los guardias usan la app **en campo** (fuera de la intranet), se requiere **Opción 2 o 3**; si solo operan dentro de las instalaciones con WiFi interno, basta **Opción 1**. En todos los casos **ISS/VMS es local** y el **almacenamiento de evidencia/video queda en la red del cliente**. Los mapas y la geocodificación (LocationIQ) pueden reemplazarse por **OSM/tiles self-host** si no se quiere egress.

---

## 3. Cuentas, llaves y servicios externos

El cliente provee (o autoriza contratar) las llaves de los servicios que use su despliegue:

| Servicio | ¿Para qué módulo? | Qué debe proporcionar | ¿Obligatorio? |
|---|---|---|---|
| **Mapas — LocationIQ** | Mapa Operativo, geocodificación | API key (`LOCATIONIQ_KEY`) — requiere egress | Sí, **o** OSM/tiles self-host (sin egress) |
| **TURN (video en vivo)** | Alerta de pánico / bodycam en vivo (WebRTC) | Servidor TURN (Metered o **coturn** self-host): URL, usuario, credencial | Si se usa video en vivo |
| **Push — FCM + EAS** | Notificaciones (tareas, despachos, chat) | Proyecto Firebase (`google-services.json`) + cuenta de servicio FCM V1 en EAS — requiere egress | Si se usa la app móvil con push (se desactiva en intranet pura) |
| **Proveedor de vista de cámara** | Videovigilancia (snapshot server-side) | API key del proveedor configurado | Si aplica a su integración |
| **VMS — ISS SecurOS** (u otro) | Videovigilancia integrada | Credenciales/endpoint del VMS; **local en la red del cliente (sin internet)** | Si integra su VMS |

> **No se usa TomTom ni ruteo/ETA** (SGS no calcula rutas; eso era de SCP). LocationIQ es solo para **mapas/tiles y geocodificación**.
>
> Las llaves **públicas por diseño** (anon key de Supabase, tiles) no son secretas. Las **secretas** (service_role, tokens de proveedores) se cargan en el backend, nunca en el navegador.

---

## 4. Datos maestros (para la carga inicial)

El cliente entrega esta información (hojas/CSV o capturada en sesión asistida):

| Dato | Detalle que debe traer | Módulo que lo usa |
|---|---|---|
| **Cliente / dependencia** | Nombre/razón social, domicilio, jurisdicción | Base del acotamiento C5 |
| **Instalaciones (sitios/puestos)** | Nombre, dirección, **latitud/longitud**, **radio de geocerca (m)**, horario, nº de elementos; marcar el **sitio principal** | Instalaciones, Mapa, Turnos, Rondines |
| **Puntos de control** | Por instalación: nombre, ubicación (lat/lng), radio, tipo (control/entrada/salida/caseta) y **método (QR/NFC/geocerca)** | Puntos de control, Rondines |
| **Zonas de control** | Zonas por instalación y **horarios** permitidos | Zonas, Credenciales |
| **Guardias / elementos** | Nombre, datos laborales, categoría/rango, nº de placa; correo si tendrán cuenta | Guardias, Turnos, App móvil |
| **Usuarios de consola** | Nombre, correo y **rol**; cuántos de los 25 y sus permisos | Usuarios y roles |
| **Recursos** | Unidades/patrullas, armamento, radios, smartphones (bodycam), otros equipos (folio/serie) | Catálogos de recursos |
| **Directorio de autoridades** | Contactos de emergencia/autoridades por jurisdicción | Directorio |
| **Catálogos** | Tipos de incidente, prioridades, motivos, tipos de persona, etc. (o se usan los de fábrica) | Transversal (`cat_opciones`) |
| **Rol de turnos inicial** | Esquema de turnos, horarios y asignación por instalación | Rol de turnos |
| **Reglas operativas** | Parámetros GPS (intervalo, ventana "en línea", margen de geocerca), **retención de bitácora/video** | Parámetros |

---

## 5. Hardware y dispositivos

| Hardware | Para qué | A cargo del cliente |
|---|---|---|
| **Cámaras IP / VMS** | Videovigilancia, muro de cámaras, inspector | Cámaras con RTSP/ONVIF o un **VMS** (ISS SecurOS) accesible; credenciales y rutas |
| **Smartphones Android** (gama media+) | App del elemento: rondín, incidentes, **bodycam HD**, GPS en segundo plano | Teléfonos con Android reciente, cámara y almacenamiento; uno por elemento que use la app |
| **Etiquetas QR / NFC** | Puntos de control (rondín) | Impresión/colocación de QR o tags NFC en cada punto |
| **Impresora de credenciales + tarjetas** | Módulo Credenciales | Impresora **CR80** (PVC) y tarjetas; opcional lectores QR/NFC en caseta |
| **Estaciones de consola** | Operadores del C5 (web) | PC/monitores; segundo monitor para el **mapa a pantalla completa** |
| **Conectividad de campo** | App móvil | Según la *Topología de red*: WiFi interno (Opción 1), datos móviles al endpoint publicado (Opción 2) o **VPN** (Opción 3). La app opera **offline** y sincroniza al reconectar |
| **MDM / gestión de dispositivos** | Distribuir la app y (si aplica) la VPN | Opcional pero recomendado: instalar el APK de EAS y el perfil de VPN en los teléfonos |

---

## 6. Requerimientos por módulo

| Área / Módulo | Qué debe proporcionar el cliente |
|---|---|
| **Panel Operativo / Tablero de supervisores** | Nada adicional (consume los datos cargados). |
| **Central / Despacho (CAD)** | Catálogos de tipo/prioridad (o de fábrica); operadores de consola. |
| **Mapa Operativo** | Coordenadas y **geocerca** de instalaciones y puntos; llave de mapas (LocationIQ) o tiles self-host. |
| **Videovigilancia** | **Cámaras** (RTSP/ONVIF) o **VMS**; credenciales/endpoints; red hacia las cámaras; política de grabación. |
| **Chats** | Push configurado (FCM/EAS) para avisos; usuarios/elementos dados de alta. |
| **Directorio de autoridades** | Lista de contactos de autoridades/emergencias. |
| **Evidencias** | Almacenamiento dimensionado; política de retención/cadena de custodia. |
| **Alerta general** | Push configurado (opcional pero recomendado). |
| **Instalaciones (sitios)** | Alta con lat/lng, radio de geocerca, horario, nº de elementos; sitio principal. |
| **Puntos de control** | Ubicación y método (QR/NFC/geocerca) + **etiquetas físicas** colocadas. |
| **Programar rondín / Bitácora / Supervisión** | Rondas esperadas por instalación; elementos con app y turno vigente. |
| **Tareas** | Catálogos de tipo (o de fábrica); fotos de instrucción si aplica. |
| **Rol de turnos** | Esquema de turnos, horarios, coordinadores y supervisores por instalación; reglas anti-fatiga. |
| **Control de accesos / Citas de visitantes** | Reglas de acceso por instalación; caseta con dispositivo para escaneo. |
| **Credenciales** | Impresora CR80 + tarjetas; plantillas/branding; fotos del personal si se credencializa. |
| **Zonas de control** | Definición de zonas y horarios por instalación. |
| **Guardias / Catálogos de recursos** | Padrón de elementos y de recursos (unidades, armamento, radios, smartphones, otros). |
| **Auditoría** | Política de retención de bitácora; usuarios con permiso de descarga (administrador). |
| **App móvil (elemento/supervisor)** | Smartphones Android; build EAS instalada (MDM o enlace); push (FCM); validación de dispositivo como bodycam-smartphone. |
| **Usuarios y roles / Parámetros / Datos del centro** | Lista de usuarios de consola y roles; parámetros GPS/retención; datos de la dependencia. |

---

## 7. Personal del cliente para el proyecto

- **Líder de proyecto / enlace operativo** (decide alcance, valida datos y aceptación).
- **TI / Infraestructura** (servidores, red, TLS, firewall, egress, respaldos).
- **Seguridad de la información / CISO** (requisitos de hardening y auditoría).
- **Responsable de datos** (entrega padrones de instalaciones, elementos, recursos).
- **Administrador(es) de SGS** (los primeros usuarios administradores del sistema).
- **Operadores y supervisores** para la capacitación.

---

## 8. Capacitación (a coordinar el cliente)

- **Sala/espacio** con proyección e internet/VPN al sistema (o al entorno de pruebas).
- **Asistentes** por perfil: operadores de consola, supervisores y administrador.
- **Dispositivos de práctica**: al menos un smartphone con la app para la parte de campo.
- Disponibilidad de agenda para las jornadas (incluidas en la implementación; adicionales se cotizan aparte).

---

## 9. Criterios de aceptación / puesta en marcha

El cliente valida, con datos reales, al menos:
1. **Acceso y 2FA** del administrador y de un operador.
2. **Acotamiento** correcto (si aplica): cada usuario ve lo que le corresponde.
3. **Mapa** con instalaciones y geocercas correctas.
4. **Rondín** de prueba (lectura QR/NFC/geocerca) desde la app.
5. **Alta y despacho** de un incidente en CAD.
6. **Videovigilancia**: al menos una cámara/VMS visible.
7. **Credencial** emitida e impresa.
8. **Push** de una tarea/despacho a un dispositivo (si se usa push).
9. **Respaldo** probado (restauración en entorno aparte).

---

## 10. Checklist resumen (pre-arranque)

- [ ] Servidor(es)/infra lista (o proyecto Supabase del cliente).
- [ ] Dominios + certificados TLS + reglas de firewall/egress.
- [ ] **Topología de red elegida** (intranet pura / endpoint de backend publicado / VPN) y firewall/egress acordes; **ISS/VMS local**.
- [ ] Llaves: mapas (o tiles self-host), TURN (o coturn), FCM/EAS (si hay push), VMS (según módulos activos).
- [ ] Datos maestros entregados (instalaciones con geocerca, puntos, elementos, recursos, directorio).
- [ ] Hardware: cámaras/VMS, smartphones Android, etiquetas QR/NFC, impresora CR80 + tarjetas, estaciones de consola.
- [ ] Usuarios de consola y roles definidos (25 incluidos).
- [ ] Etiquetas de puntos de control colocadas en campo.
- [ ] Equipo del proyecto y agenda de capacitación confirmados.
- [ ] Política de retención (bitácora/video) y respaldos acordada.

---

*SGS — Requerimientos del Cliente para la Implementación (C4/C5) · v1.0 · Diciembre 2026.*
