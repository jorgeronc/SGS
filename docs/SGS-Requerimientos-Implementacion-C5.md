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

---

## 2. Red, seguridad y certificados

- **Dominios internos** para web y backend (p. ej. `sgs.midependencia.gob.mx`, `api-sgs.midependencia.gob.mx`).
- **Certificados TLS** (CA interna o pública) para ambos dominios.
- **Reverse-proxy** (Nginx/IIS) o equivalente, y reglas de **firewall**.
- **Política de salida a internet (egress)**: lista blanca por host para las funciones que lo requieren (mapas, push/FCM, TURN, VMS en nube). En modo **aislado**, esos módulos se desactivan o usan alternativas self-host.
- **Servidor de correo (SMTP)** interno si se habilitará recuperación/alta por correo.
- Directorio corporativo / **SSO** (si se desea integrar identidades — a evaluar).
- Requisitos de **auditoría y hardening** propios de la dependencia (para el equipo de TI).

---

## 3. Cuentas, llaves y servicios externos

El cliente provee (o autoriza contratar) las llaves de los servicios que use su despliegue:

| Servicio | ¿Para qué módulo? | Qué debe proporcionar | ¿Obligatorio? |
|---|---|---|---|
| **Mapas — LocationIQ** | Mapa Operativo, geocodificación | API key (`LOCATIONIQ_KEY`) | Sí (o usar OSM/tiles self-host) |
| **Mapas — TomTom** | Ruteo de despacho (app móvil) | API key (`TOMTOM_API_KEY`) | Si se usa ruteo móvil |
| **TURN (video en vivo)** | Alerta de pánico / bodycam en vivo (WebRTC) | Servidor TURN (Metered o **coturn** self-host): URL, usuario, credencial | Si se usa video en vivo |
| **Push — FCM + EAS** | Notificaciones (tareas, despachos, chat) | Proyecto Firebase (`google-services.json`) + cuenta de servicio FCM V1 en EAS | Si se usa la app móvil con push |
| **Proveedor de vista de cámara** | Videovigilancia (snapshot server-side) | API key del proveedor configurado | Si aplica a su integración |
| **VMS — ISS SecurOS** (u otro) | Videovigilancia integrada | Credenciales/endpoint del VMS y alcance de integración | Si integra su VMS |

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
| **Conectividad de campo** | App móvil | Datos/WiFi para los elementos (la app opera **offline** y sincroniza al reconectar) |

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
- [ ] Llaves: mapas, TURN, FCM/EAS, VMS (según módulos activos).
- [ ] Datos maestros entregados (instalaciones con geocerca, puntos, elementos, recursos, directorio).
- [ ] Hardware: cámaras/VMS, smartphones Android, etiquetas QR/NFC, impresora CR80 + tarjetas, estaciones de consola.
- [ ] Usuarios de consola y roles definidos (25 incluidos).
- [ ] Etiquetas de puntos de control colocadas en campo.
- [ ] Equipo del proyecto y agenda de capacitación confirmados.
- [ ] Política de retención (bitácora/video) y respaldos acordada.

---

*SGS — Requerimientos del Cliente para la Implementación (C4/C5) · v1.0 · Diciembre 2026.*
