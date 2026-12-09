# SGS — Ficha Técnica de Arquitectura y Seguridad (Visión General)

**Sistema de Gestión de Seguridad (SGS) — Edición Institucional C5 / C4**
Documento descriptivo para el área de TI del cliente
Arquitectura · Seguridad · Dependencias · Operación

**Versión 1.0 · Diciembre 2026**

> Documento **general y entregable**: describe la solución a nivel de **capacidades y controles**. No incluye detalles de implementación propiedad del desarrollador (modelo de datos, componentes internos, tecnologías específicas del producto).

---

## 1. Objeto

Describir, a nivel general, la **arquitectura** y los **controles de seguridad** del Sistema de Gestión de Seguridad (SGS) en su despliegue **On-Premise** para un Centro de monitoreo institucional (C5/C4), de modo que el área de TI del cliente pueda evaluar su encaje en su infraestructura, red y políticas de seguridad.

## 2. Descripción general de la solución

- SGS es una **plataforma integral de gestión de seguridad** compuesta por:
  - una **consola web** (Central de Operaciones), para operadores, supervisores, coordinadores y administración; y
  - una **aplicación móvil (Android)** para el personal de seguridad (elementos) en campo.
- Ambas trabajan sobre una **misma base de información**, sin que el cliente deba operar componentes de aplicación adicionales.
- Se entrega en **modalidad On-Premise**: la totalidad de los datos operativos, la evidencia y el video residen en la **infraestructura del cliente**.

## 3. Arquitectura general

La solución se organiza, a nivel lógico, en los siguientes componentes (se describen por **función**, no por producto):

- **Base de datos relacional**: núcleo del sistema; almacena la operación y aplica las reglas de acceso a nivel de dato.
- **Servicio de autenticación e identidad**: gestiona el inicio de sesión, los tokens de sesión y el **segundo factor (2FA)**.
- **Almacenamiento de objetos**: resguarda fotos, video (bodycam/transmisión) y documentos de evidencia.
- **Mensajería/eventos en tiempo real**: habilita las vistas en vivo (central de despacho, mapa, chat, cambios de estado).
- **Funciones de servidor**: tareas puntuales del lado del servidor (p. ej. alta de usuarios, relevo de notificaciones, resolución de la vista de cámara).
- **Consola web** y **aplicación móvil** como capas de presentación/uso.

> Nota: el sistema **no requiere un servidor de aplicaciones intermedio** adicional; las capas de presentación consumen los servicios anteriores de forma directa y segura.

## 4. Modalidad de despliegue y topología de red

- **Despliegue On-Premise** sobre la infraestructura del cliente (datos, evidencia y video dentro de su red).
- La **web de consola** se publica por **HTTPS**; el tiempo real viaja sobre el mismo canal seguro.
- **Topologías típicas** (la consola web puede permanecer **solo-intranet**):
  1. **Intranet pura (aislada):** la app móvil opera solo en la red interna (WiFi); sin salida a internet se habilitan alternativas internas (mapas y video en vivo autohospedados) y se desactivan las notificaciones externas.
  2. **Intranet con endpoint publicado:** se publica únicamente el punto de acceso del backend (vía reverse-proxy / WAF) para que la app móvil llegue desde datos móviles.
  3. **App móvil por VPN:** los dispositivos se conectan por VPN del cliente, sin exponer el backend a internet.
- El **sistema de videovigilancia (VMS)** del cliente permanece **local** en su red.
- **Salida a internet (egress):** solo la requieren ciertas funciones (sección 7) y puede **restringirse por lista blanca** o **deshabilitarse**.

## 5. Requisitos de infraestructura (orientativos, a cargo del cliente)

- Servidor(es) con sistema operativo de servidor vigente; dimensionamiento según número de instalaciones, cámaras, usuarios y **política de retención de video**.
- Motor de base de datos y almacenamiento de objetos (provistos/soportados por la solución en el despliegue).
- Red interna, **certificados TLS**, reverse-proxy y reglas de **firewall**.
- Energía/UPS y, de requerirse operación 24/7, esquema de alta disponibilidad.
- El dato que más crece es el **video y la evidencia**; el disco se dimensiona a partir de la retención acordada.

*(No incluye hardware: servidores, equipos de consola, cámaras/VMS, teléfonos, impresora de credenciales y etiquetas QR/NFC los provee el cliente.)*

## 6. Seguridad

Controles de seguridad del sistema, en **defensa en profundidad**:

### 6.1 Autenticación
- Inicio de sesión con usuario y contraseña y **segundo factor obligatorio (2FA/TOTP)** en la consola web; sin segundo factor no se accede a la operación.
- En la aplicación móvil, las funciones de mando se reservan a supervisor o superior; el dispositivo se valida para su uso.

### 6.2 Autorización (control de acceso)
- **Control de acceso a nivel de dato:** la base de datos filtra cada consulta según la identidad del usuario; la aplicación **no es el único guardián**.
- **Control de acceso por módulo (por rol):** cada rol ve y usa únicamente los módulos y acciones autorizados.
- **Aislamiento por dependencia:** el sistema puede acotar a un usuario a la información de su propia dependencia/instalaciones (operación mono-dependencia para el C5).

### 6.3 Integridad y no repudio
- **No se elimina información:** los registros se **cancelan con motivo** (operación append-only).
- **Folios automáticos** por módulo (el usuario no teclea folios).
- **Bitácora de auditoría** por registro: altas, cambios (valores antes/después), cancelaciones y consultas, con usuario y fecha; **exportable solo por administrador**.
- **Cadena de custodia** de la evidencia, estrictamente append-only.

### 6.4 Cifrado
- **En tránsito:** TLS (HTTPS) en todo el perímetro, con certificados del cliente o CA interna.
- **En reposo:** cifrado a nivel de disco/volumen y de base de datos según la política del cliente (bajo su control en On-Premise).
- **Secretos** (llaves de terceros, claves de servicio): se resguardan del lado del servidor; nunca viajan al navegador, salvo las claves públicas por diseño, que de por sí quedan gobernadas por el control de acceso a nivel de dato.

### 6.5 Gestión de identidades corporativas
- Usuarios locales con 2FA de forma nativa. La integración con **SSO (SAML/OIDC) o directorio corporativo (LDAP/AD)** se evalúa por proyecto según los requisitos del cliente.

## 7. Dependencias externas y su manejo On-Premise

Algunas funciones pueden apoyarse en servicios de terceros; para On-Premise cada una ofrece **modo conectado** (salida a internet controlada), **alternativa autohospedada** o **deshabilitar**:

| Función | ¿Requiere internet? | Alternativa On-Premise |
|---|---|---|
| **Mapas y geocodificación** | Sí, salvo autohospedaje | Mapas/geocodificación **autohospedados** (100% offline) |
| **Notificaciones push** (tareas, despachos, chat) | Sí | Avisos **dentro de la plataforma** / tiempo real |
| **Video en vivo / alerta de pánico** | Sí, salvo autohospedaje | Servidor de retransmisión **autohospedado** en la red del cliente |
| **Videovigilancia (video real)** | No (es del cliente) | Integración con el **VMS local** del cliente (p. ej. ISS SecurOS, Milestone, Genetec) |

- **Conectado (recomendado):** salida a internet restringida por lista blanca solo a las funciones que el cliente decida conservar.
- **Aislado / air-gapped:** sin salida a internet; se habilitan las alternativas autohospedadas y la integración con el VMS local. La operación central —rondines, GPS, turnos, accesos, incidentes, evidencias y reportes— **funciona completamente aislada**.

> La edición C5 **no incluye** módulos de asistente de inteligencia artificial ni de seguridad logística; por lo tanto, no introduce las dependencias externas asociadas a ellos.

## 8. Datos: retención, respaldo y recuperación

- **Retención** configurable por política (p. ej. bitácora por días; video/evidencia por meses); el cliente define los periodos y dimensiona el disco.
- **Respaldo** de la base de datos y del almacenamiento de objetos (fotos/evidencia/video); frecuencia y ventana a criterio del cliente.
- **Recuperación ante desastres (DR):** réplica de base y copia off-site del almacenamiento; RTO/RPO a definir en el proyecto.

## 9. Actualizaciones y soporte

- **Actualizaciones** aplicadas en **ventanas pactadas** con el cliente (a diferencia de un servicio en nube continuo).
- **Soporte técnico y actualizaciones** por **12 (doce) meses** a partir de la fecha del acta de entrega-recepción, conforme a los niveles de servicio acordados.

## 10. Responsabilidades (resumen)

| Proveedor | Cliente |
|---|---|
| Software, implementación, configuración y puesta en marcha | Infraestructura, red, TLS, firewall y energía |
| Capacitación y documentación de operación | Datos maestros y hardware (servidores, cámaras/VMS, teléfonos, etiquetas, impresora) |
| Soporte y actualizaciones (12 meses) | Políticas de respaldo, retención y seguridad; egress autorizado |

## 11. Alcance funcional (módulos de la edición C5)

A nivel de capacidad, la plataforma incluye: **Panel Operativo** y **Tablero de supervisores**; **Central de Despacho (CAD)**, **Mapa Operativo**, **Videovigilancia** (integra el VMS del cliente), **Chat**, **Directorio de autoridades**, **Evidencias** y **Alerta general**; **Instalaciones/puestos**, **Puntos de control**, **Rondines** (QR/NFC/geocerca), **Tareas**, **Bitácora de seguridad**, **Supervisión** y **Rol de turnos**; **Control de accesos**, **Citas de visitantes**, **Credenciales** y **Zonas de control**; **Guardias/elementos** y **Catálogos de recursos**; **Auditoría**; **Reporte de operación**; y la **aplicación móvil** del elemento/supervisor (rondín, incidentes, bodycam, accesos y chat, con operación sin conectividad).

---

*SGS — Ficha Técnica de Arquitectura y Seguridad (Visión General) · v1.0 · Diciembre 2026. Documento descriptivo; no incluye información de implementación propiedad del desarrollador.*
