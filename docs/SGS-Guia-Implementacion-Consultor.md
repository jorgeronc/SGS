# SGS — Guía de Implementación (Manual del Consultor)

**Sistema de Gestión de Seguridad (SGS)**
Herramienta interna para el consultor de implementación
Escenarios: SaaS (nube gestionada) y On-Premise · Sección especial C5

**Versión 1.0 · Diciembre 2026 · USO INTERNO — NO ENTREGAR AL CLIENTE**

> Esta guía entrena al consultor para **conducir al cliente** desde el arranque hasta la puesta en operación. Los **pasos técnicos duros** (instalación, migraciones, edge functions, despliegue) se **resumen aquí y se remiten** al `SGS-OnPremise-Manual-Implementacion.md`. Documentos de apoyo: `SGS-Requerimientos-Implementacion-C5.md`, `SGS-Demo-C5-Setup.md`, `SGS-Modulos-y-Funciones(-C5).md`, `SGS-OnPremise-Arquitectura-Seguridad.md` y `SGS-Precios(-Interno).md`.

---

## 0. Cómo usar esta guía

- Léela completa **antes** de tu primer proyecto; en campo úsala por fases (sección 3) con sus checklists (sección 10) y anexos (sección 15).
- Lo marcado **[Remite al Manual On-Premise]** significa: no reescribas comandos aquí; abre el manual y ejecútalo desde ahí.
- Todo lo que entregues al cliente sale de los **documentos entregables** (Ficha Técnica, Módulos y Funciones, cotización/anexo). Esta guía **no se comparte**.
- Control de versiones al final; mantén una bitácora de lecciones aprendidas por proyecto.

## 1. El consultor de implementación

**Rol:** llevar al cliente de la firma del contrato a la operación real, coordinando a TI del cliente, al área de seguridad y al equipo técnico del proveedor.

**Responsabilidades:**
- Entender la operación de seguridad del cliente y traducirla a la configuración de SGS.
- Conducir las sesiones (kickoff, levantamiento, capacitación, aceptación) y mantener el plan.
- Validar prerequisitos, coordinar la instalación con el técnico, y asegurar la aceptación.
- Capacitar al personal y dejar al cliente **autosuficiente** en la operación diaria.
- Documentar actas y entregables; cerrar y transferir a soporte.

**Qué promete y qué no:**
- **Sí:** poner a operar los módulos contratados, capacitar, acompañar el arranque, soporte 12 meses.
- **No:** hardware, cámaras, VMS, red/TLS (los provee el cliente); desarrollos a la medida fuera de alcance sin cambio de contrato; prometer funciones que no existen (Copiloto/Logística no van en C5).

**Postura:** claridad y honestidad sobre alcance y tiempos; nunca "sí" a lo que no se puede; escalar a tiempo. Confidencialidad total sobre la información del cliente.

## 2. Panorama de SGS (dominio del producto)

- **Qué es:** plataforma integral de gestión de seguridad = **consola web** (Central de Operaciones) + **app móvil Android** (elemento/supervisor), sobre una misma base de datos.
- **Qué resuelve:** operación de seguridad dispersa (papel/Excel/radio) → mando y control unificado, trazabilidad total (WORM + auditoría + cadena de custodia), verificación de rondines (QR/NFC/geocerca), control de accesos y credenciales, evidencia probatoria, reportes.
- **Módulos (familias):** Información (Panel, Tablero de supervisores) · Central de Operaciones (CAD, Mapa, Videovigilancia, Chat, Directorio, Evidencias, Alerta) · Vigilancia en sitio (Sitios, Puntos de control, Rondines, Tareas, Bitácora, Supervisión, Turnos) · Control de acceso (Accesos, Citas visitantes, Credenciales, Zonas) · Recursos y personal (Guardias, Catálogos de recursos, Auditoría) · App móvil · Add-ons (CEDIS, Seguridad Logística, Contratos, Copiloto IA — **no aplican a C5**).
- **Arquitectura (alto nivel):** base de datos relacional + autenticación con 2FA + almacenamiento de objetos + tiempo real + funciones de servidor. Sin servidor de aplicaciones intermedio.
- **Transversales que debes saber explicar:** WORM (no se borra, se cancela), folios automáticos, bitácora antes/después, RLS (acceso por dato), RBAC (acceso por módulo), acotamiento por cliente, operación offline en móvil, tiempo real.

> **Regla de oro del discurso:** habla de **capacidades y beneficios** con el cliente; el "cómo" técnico (esquema, migraciones, stack) es del desarrollador y vive en los documentos internos.

## 3. Metodología de implementación (fases)

Cada fase: **objetivo · actividades · responsable · entregable · duración típica**.

| Fase | Objetivo | Actividades clave | Responsable | Entregable | Duración típica |
|---|---|---|---|---|---|
| **F0 — Kickoff y alcance** | Alinear alcance, equipo y plan | Reunión de arranque; confirmar módulos, escenario (SaaS/On-Prem/C5), roles del proyecto, calendario | Consultor | Acta de kickoff + plan | 1 sesión |
| **F1 — Levantamiento** | Reunir todo lo que el cliente debe proveer | Infra, red, llaves, datos maestros, hardware (usar `SGS-Requerimientos`) | Consultor + TI cliente | Matriz de requisitos (Anexo 15.4) llena | 3–5 días |
| **F2 — Preparación del entorno** | Dejar listo dónde vivirá SGS | SaaS: proyecto/instancia; On-Prem: servidor, Docker/Postgres, TLS, egress | TI cliente + técnico proveedor | Entorno disponible | 2–5 días |
| **F3 — Instalación y despliegue** | Instalar SGS | Esquema (migraciones), edge functions, frontend, móvil **[Remite al Manual On-Premise]** | Técnico proveedor | Sistema instalado | 1–2 días |
| **F4 — Configuración operativa** | Configurar la operación | Sitios/geocercas, puntos, zonas, catálogos, roles/RBAC, usuarios, turnos | Consultor | Operación configurada | 2–4 días |
| **F5 — Integraciones** | Conectar terceros | VMS, mapas, push, video en vivo (según escenario) | Técnico + TI cliente | Integraciones operando | 1–3 días |
| **F6 — Carga de datos maestros** | Cargar la realidad del cliente | Instalaciones, elementos, recursos, directorio, usuarios | Consultor + cliente | Datos cargados | 1–3 días |
| **F7 — Pruebas y aceptación** | Validar que opera | Pruebas de humo (sección 10) con el cliente | Consultor + cliente | Acta de puesta en operación (Anexo 15.3) | 1 sesión |
| **F8 — Capacitación** | Dejar al personal capaz | Capacitación por perfil (sección 9) | Consultor | Constancias/lista (Anexo 15.5) | 2–4 sesiones |
| **F9 — Puesta en marcha** | Arranque real acompañado | Operación asistida los primeros días; ajustes finos | Consultor | Operación en vivo | 3–10 días |
| **F10 — Cierre y transición** | Cerrar y pasar a soporte | Entrega de documentación, actas, alta en soporte | Consultor | Acta de cierre + alta AMS | 1 sesión |

> Ajusta duraciones al tamaño del centro y al escenario. On-Premise aislado y C5 tienden al extremo alto por integración y validaciones de TI.

## 4. Escenarios de despliegue

### 4.1 SaaS (nube gestionada)
- Más rápido: no hay servidor del cliente; se aprovisiona la instancia y se configura. Arranque en días.
- Ideal para clientes que no exigen datos en su infraestructura.
- Fases F2/F3 se reducen a provisión y configuración.

### 4.2 On-Premise
- Datos en la infraestructura del cliente. Requiere servidor, red, TLS, egress.
- Dos sub-modos:
  - **Conectado:** egress por lista blanca a las funciones que conserven (mapas, push, IA si aplica).
  - **Aislado / intranet:** sin salida a internet; alternativas self-host (mapas/tiles, coturn para video) y sin push externo. Define la topología de red (intranet pura / endpoint publicado / VPN) con TI.
- Instalación **[Remite al Manual On-Premise]**.

### 4.3 Cómo decidir con el cliente
- ¿Exige soberanía de datos / licitación? → On-Premise. ¿Red aislada? → aislado + self-host.
- ¿Guardias en campo con la app fuera de la red? → endpoint publicado o VPN.
- ¿Quiere arrancar rápido y sin operar infra? → SaaS.

## 5. Guion de sesiones con el cliente

Para cada sesión: **objetivo · a quién citar · qué llevar · agenda · qué obtener**.

- **Kickoff (F0):** objetivo alinear alcance y plan. Citar: líder de proyecto, TI, seguridad. Llevar: alcance/cotización, plan tentativo. Obtener: equipo confirmado, calendario, acta de kickoff.
- **Levantamiento (F1):** objetivo reunir requisitos. Citar: TI (infra/red), seguridad (operación), responsable de datos. Llevar: `SGS-Requerimientos` y la matriz (Anexo 15.4). Obtener: matriz llena, accesos, decisiones de red.
- **Walkthrough de configuración (F4):** objetivo validar cómo quedará la operación. Citar: seguridad + administrador SGS del cliente. Llevar: entorno ya instalado. Obtener: visto bueno de sitios/roles/turnos.
- **Capacitación (F8):** objetivo capacitar por perfil. Citar: operadores, supervisores, coordinadores, administrador, muestra de guardias. Llevar: guiones de la sección 9, dispositivos de práctica. Obtener: lista de asistencia (Anexo 15.5).
- **Aceptación (F7):** objetivo validar operación. Citar: líder de proyecto + seguridad + TI. Llevar: checklist de pruebas (sección 10). Obtener: acta de puesta en operación firmada (Anexo 15.3).
- **Cierre (F10):** objetivo cerrar y pasar a soporte. Obtener: acta de cierre, alta en soporte, encuesta de satisfacción.

**Preguntas clave de levantamiento:** ¿cuántas instalaciones y dónde (coordenadas)? ¿cuántos elementos y turnos? ¿cuántos usuarios de consola y qué roles? ¿tienen cámaras/VMS y cuál? ¿la app se usará en campo (fuera de la red)? ¿política de retención de video? ¿exigen aislamiento?

## 6. Configuración por módulo (paso a paso con el cliente)

Orden recomendado y buenas prácticas:

1. **Datos del centro y parámetros:** jurisdicción, GPS (intervalo, ventana "en línea", margen de geocerca), retención de bitácora/video.
2. **Instalaciones (sitios):** alta con **coordenadas y radio de geocerca** (clic en el mapa o buscar dirección). Marca el **sitio principal** (para el encuadre del mapa). Define horario y nº de elementos.
3. **Puntos de control:** por instalación; define método (QR/NFC/geocerca) y radio. **Imprime y coloca las etiquetas físicas** (coordinar con el cliente).
4. **Zonas de control:** zonas por instalación con horario (base de credenciales).
5. **Catálogos:** tipos de incidente/tarea, motivos, tipos de persona (o usar los de fábrica).
6. **Roles (RBAC):** crea los roles restringidos por módulo según el organigrama (ver sección 12 y guía de demo). Para C5, el rol institucional (27 módulos).
7. **Usuarios:** alta con rol; activa **2FA** en el primer acceso (ten a la mano app de autenticación). Vincula usuario↔guardia solo para la app móvil.
8. **Guardias/elementos y catálogos de recursos:** padrón de personal; unidades, armamento, comunicación, smartphones-bodycam, otros.
9. **Rol de turnos:** crea y **activa** el turno (no dejarlo en borrador); asigna guardias y supervisores por sitio. Explica anti-fatiga y relevo automático.
10. **Videovigilancia:** da de alta cámaras o integra el VMS del cliente; valida visualización.
11. **Accesos/credenciales:** configura caseta, emisión de credenciales (impresora CR80), citas de visitantes.

> **Buenas prácticas:** configura con datos reales desde el inicio (no de prueba que luego se mezclan); valida geocercas en el mapa; crea primero un rol administrador del cliente y que ellos creen el resto bajo tu guía.

## 7. Datos maestros e integraciones

- **Datos maestros:** usa la matriz (Anexo 15.4). Pide lo esencial primero: instalaciones con coordenadas+geocerca, elementos, usuarios/roles, puntos de control.
- **VMS:** credenciales/endpoint del VMS del cliente (ISS SecurOS / Milestone / Genetec); queda **local**. Valida una cámara visible en la consola.
- **Mapas:** llave del proveedor (conectado) o **tiles self-host** (aislado).
- **Push:** proyecto FCM + credenciales (si hay app con notificaciones); en aislado se opera con avisos in-app.
- **Video en vivo (alerta/bodycam):** servidor TURN gestionado (conectado) o **coturn self-host** (aislado).
- **On-Premise, reapuntar push:** recuerda el paso del manual para que el endpoint de notificaciones apunte al backend del cliente **[Remite al Manual On-Premise]**.

## 8. Dimensionamiento

- **Usuarios de consola:** la licencia base cubre un bloque (p. ej. 25 simultáneos en C5 Estándar); usuarios adicionales se cotizan aparte.
- **Almacenamiento de video (lo que más crece):**
  - Bodycam ≈ **1.35–2.7 GB por hora grabada** (720p). Alerta de pánico ≈ **40–110 MB** por evento (tope 5 min).
  - **Fórmula:** `GB ≈ nº equipos × horas grabadas/día × días de retención × (1.35–2.7 GB/h)`.
  - Ejemplo: 5 equipos, ~40 min/día c/u, 90 días → ~400–810 GB. Aprovisiona con holgura (~1 TB).
- **Retención:** acordar días (bitácora) y meses (video); el disco se dimensiona a ese **pico acumulado**, no multiplicando periodos.
- La **videovigilancia de cámaras fijas** (VMS) es almacenamiento aparte y local, no de SGS.

## 9. Capacitación por perfil

Temario y ejercicio práctico por perfil:

- **Operador de consola:** CAD (recepción, despacho, estados), Mapa Operativo, Videovigilancia, Chat, Evidencias, Alerta. *Ejercicio:* levantar y despachar un incidente de principio a fin.
- **Supervisor:** Supervisión de rondines, Tablero de supervisores, Tareas, revisión de bitácora de seguridad. *Ejercicio:* revisar cobertura y novedades del turno.
- **Coordinador:** Rol de turnos (crear/activar/relevo), reportes de operación. *Ejercicio:* armar y activar un turno con anti-fatiga.
- **Administrador SGS (cliente):** usuarios y roles (RBAC), parámetros, datos del centro, auditoría/exportación, catálogos. *Ejercicio:* crear un rol restringido y un usuario con 2FA.
- **Guardia (app móvil):** turno vigente, rondín (QR/NFC/geocerca, offline), incidentes con foto/GPS, accesos en caseta, bodycam, chat. *Ejercicio:* ronda completa + levantar incidente + bodycam.

> Evalúa que "quedó": cada asistente ejecuta su ejercicio sin ayuda. Deja la lista de asistencia (Anexo 15.5).

## 10. Pruebas de aceptación y "definición de terminado"

Checklist de puesta en operación (con datos reales):
1. Acceso web con **2FA** (administrador y un operador).
2. **Acotamiento** correcto (C5/multi-cliente): cada usuario ve solo lo suyo.
3. **Mapa** con instalaciones y geocercas correctas; abre en el sitio principal.
4. **Rondín** de prueba desde la app (QR/NFC/geocerca), incluso offline.
5. **Incidente** levantado y **despachado** en CAD (con guardias del turno).
6. **Videovigilancia:** al menos una cámara/VMS visible.
7. **Credencial** emitida e impresa; **acceso** registrado en caseta.
8. **Push** de una tarea/despacho (si aplica el escenario).
9. **Reporte de operación** del día genera datos.
10. **Respaldo** probado (On-Premise).

**Definición de terminado:** checklist completo + capacitación impartida + actas firmadas + alta en soporte.

## 11. Solución de problemas comunes (implementación)

| Síntoma | Causa probable | Acción |
|---|---|---|
| El login entra pero las pantallas salen vacías | Falta aplicar migraciones / llave anon equivocada | Verificar esquema y variables **[Manual On-Premise]** |
| No aparecen guardias para despachar | Incidente sin sitio, o turno no **activo** hoy para el sitio | Asignar sitio al incidente; activar el turno en Rol de turnos |
| El usuario acotado no ve sus turnos | Turno creado por otro cliente o con sitios de otros | El turno debe crearlo un usuario del mismo cliente / roster exclusivo del sitio |
| No llegan notificaciones push | Endpoint de push sin reapuntar / sin egress FCM | Reapuntar endpoint **[Manual On-Premise]** y revisar egress |
| Build del frontend falla por variables | Faltan variables públicas al construir | Definirlas antes del build **[Manual On-Premise]** |
| Mapa sin tiles en red aislada | Sin egress al proveedor de mapas | Configurar tiles self-host |
| Video de alerta "error" al guardar | — (ya resuelto por segmentación) | Confirmar versión vigente del sistema |
| Cámara no se ve | Red/credenciales del VMS | Revisar conectividad y credenciales del VMS con TI |

## 12. Seguridad y control de acceso (cómo configurarlo)

- **2FA:** obligatorio en web; guía al usuario a registrar su TOTP en el primer acceso.
- **RBAC por módulo:** crea roles restringidos; asigna solo los módulos del perfil. Administrador ve todo.
- **Acotamiento por cliente (multi-tenant / C5 mono-tenant):** asigna el cliente al usuario para que solo vea su información (ver guía de demo y sección C5).
- **WORM/auditoría:** explica al cliente que nada se borra (se cancela con motivo) y que todo queda auditado y exportable por el administrador.
- **Secretos/llaves:** nunca en el navegador; se cargan del lado del servidor.

## 13. Buenas prácticas y errores a evitar

- No arranques sin la **matriz de requisitos** completa (sobre todo coordenadas, VMS y decisión de red).
- No configures con datos "de prueba" que luego se mezclan con los reales.
- No prometas módulos fuera de alcance (Copiloto/Logística no van en C5).
- Valida **geocercas** en el mapa antes de capacitar (rondines dependen de ellas).
- Activa siempre el **turno** (borrador no despacha guardias).
- Deja al **administrador del cliente** capaz de crear usuarios/roles sin ti.
- Documenta cada decisión en actas; no cierres sin aceptación firmada.
- Maneja expectativas de tiempo: On-Premise aislado y C5 llevan más por integración/validación.

## 14. Transición a soporte (AMS)

- Al cerrar: entrega documentación (manual de operación, guía de admin, Ficha Técnica), actas firmadas y credenciales de administración al cliente.
- Alta en **soporte 12 meses** (desde el acta de entrega-recepción), con canal y niveles de servicio.
- Explica el proceso de **actualizaciones** (ventanas pactadas en On-Premise) y cómo escalar incidencias.
- Agenda una revisión post-arranque (p. ej. a 30 días).

## 15. Sección especial — C5 (Centro de monitoreo institucional)

**Contexto:** un C5/C4 es **mono-cliente** (todo el sistema es de esa dependencia). On-Premise casi siempre; compra por licitación; soberanía de datos.

**Qué cambia respecto a un cliente de seguridad privada:**
- **Alcance de módulos:** solo los C5 (ver `SGS-Modulos-y-Funciones-C5`); **sin** Copiloto IA, Seguridad Logística, CEDIS, Contratos/Clientes ni Cumplimiento/SLA.
- **Mono-tenant:** todos los usuarios pertenecen al mismo cliente; el acotamiento hace que vean su operación; el administrador ve todo.
- **Lenguaje:** "instalaciones" en vez de "clientes/sitios de terceros"; "elementos" / "operadores de consola".
- **Topología de red:** definir con TI (intranet pura / endpoint publicado / VPN); **VMS local**; retención de video dimensionada aparte.
- **Documentos a usar:** Ficha Técnica de Arquitectura y Seguridad (entregable), Anexo Técnico, Requerimientos C5, guía de demo (rol de 27 módulos + asignación de cliente + mapa en geocerca).
- **Puesta en marcha del rol/usuario C5:** crear el rol institucional (27 módulos), crear usuarios, asignar el cliente para el acotamiento, y que los turnos del C5 los cree un usuario del C5 **[ver `SGS-Demo-C5-Setup`]**.

**Riesgos típicos C5:** ciclos de compra largos; validaciones de TI/seguridad exigentes; expectativa de aislamiento total (prepara el modo air-gapped y sus self-host); dimensionamiento de video.

---

## Anexos (plantillas listas para usar)

### 15.1 Checklist maestro de prerequisitos (antes de instalar)
- [ ] Escenario definido (SaaS / On-Premise conectado / aislado) y, si aplica, topología de red.
- [ ] Servidor/infra listo (On-Prem) o instancia provista (SaaS).
- [ ] Dominios + certificados TLS + firewall/egress.
- [ ] Llaves según módulos: mapas (o tiles self-host), push (FCM/EAS), video (TURN o coturn), VMS.
- [ ] Datos maestros entregados (Anexo 15.4).
- [ ] Hardware del cliente: servidores, estaciones, cámaras/VMS, smartphones, etiquetas QR/NFC, impresora de credenciales.
- [ ] Usuarios de consola y roles definidos.
- [ ] Equipo del proyecto y calendario confirmados.
- [ ] Política de retención (bitácora/video) y respaldos acordada.

### 15.2 Acta de kickoff (plantilla)
```
ACTA DE INICIO (KICKOFF) — IMPLEMENTACIÓN SGS
Cliente: _______________________   Proyecto/Contrato: _______________
Fecha: ____________   Lugar/Modalidad: _______________
Asistentes (nombre / cargo / área):
  - ____________________________________________
Alcance confirmado (módulos / escenario): ____________________________
Equipo del proyecto:
  - Líder cliente: ____________  TI: ____________  Seguridad: ____________
  - Consultor proveedor: ____________  Técnico: ____________
Plan y fechas clave (F1–F10): ________________________________________
Riesgos/supuestos iniciales: _________________________________________
Acuerdos y siguientes pasos: _________________________________________
Firmas: Cliente ______________   Proveedor ______________
```

### 15.3 Acta de puesta en operación (aceptación) (plantilla)
```
ACTA DE PUESTA EN OPERACIÓN — SGS
Cliente: _______________________   Proyecto/Contrato: _______________
Fecha: ____________
Pruebas de aceptación (marcar):
  [ ] Acceso web + 2FA            [ ] Rondín desde app (incl. offline)
  [ ] Acotamiento por usuario     [ ] Incidente levantado y despachado
  [ ] Mapa y geocercas            [ ] Videovigilancia/VMS visible
  [ ] Credencial emitida/acceso   [ ] Notificaciones push (si aplica)
  [ ] Reporte de operación        [ ] Respaldo probado (On-Prem)
Observaciones / pendientes menores: __________________________________
El cliente acepta el sistema en operación: SÍ ___  CON RESERVAS ___
Firmas: Cliente ______________   Proveedor ______________
```

### 15.4 Matriz de datos maestros (plantilla)
```
MATRIZ DE DATOS MAESTROS — SGS
1) Centro/dependencia: nombre, domicilio, jurisdicción.
2) Instalaciones (una fila por instalación):
   nombre | dirección | latitud | longitud | radio geocerca (m) | horario | nº elementos | principal (S/N)
3) Puntos de control (por instalación):
   instalación | nombre | lat | lng | radio (m) | tipo (control/entrada/salida/caseta) | método (QR/NFC/geocerca)
4) Zonas de control: instalación | zona | horario permitido
5) Guardias/elementos: nombre | datos laborales | categoría/rango | placa | correo (si tendrá cuenta)
6) Usuarios de consola: nombre | correo | rol | módulos (si rol a medida)
7) Recursos: tipo (unidad/armamento/radio/smartphone/otro) | folio/serie | estatus
8) Directorio de autoridades: nombre | tipo | teléfono | zona
9) Parámetros: intervalo GPS | ventana en línea | margen geocerca | retención bitácora | retención video
```

### 15.5 Lista de asistencia a capacitación (plantilla)
```
CAPACITACIÓN SGS — LISTA DE ASISTENCIA
Cliente: __________________  Fecha: __________  Sesión/Perfil: __________
Instructor: __________________
# | Nombre | Cargo/Área | Perfil (operador/supervisor/coord/admin/guardia) | Firma
1 |        |            |                                                   |
2 |        |            |                                                   |
Temario cubierto: ____________________________________________________
Ejercicio práctico realizado por los asistentes: SÍ ___  NO ___
```

### 15.6 Acta de cierre y transición a soporte (plantilla)
```
ACTA DE CIERRE Y TRANSICIÓN A SOPORTE — SGS
Cliente: _______________________   Proyecto/Contrato: _______________
Fecha de entrega-recepción: ____________
Entregables entregados:
  [ ] Sistema en operación   [ ] Documentación (operación/admin/Ficha Técnica)
  [ ] Actas (kickoff, puesta en operación)   [ ] Constancias de capacitación
  [ ] Credenciales de administración al cliente
Soporte: 12 meses a partir de esta fecha. Canal: ______________  SLA: ______________
Revisión post-arranque agendada: ____________
Firmas: Cliente ______________   Proveedor ______________
```

---

## Control de versiones
| Versión | Fecha | Cambios | Autor |
|---|---|---|---|
| 1.0 | Dic 2026 | Versión inicial | — |

*SGS — Guía de Implementación (Manual del Consultor) · v1.0 · USO INTERNO.*
