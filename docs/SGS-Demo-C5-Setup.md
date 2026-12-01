# SGS — Preparar usuario de demostración C5 / C4

Guía para dejar un **usuario de demostración** de un **centro de monitoreo institucional**
(C5 por estado / C4 por municipio) que gestiona la seguridad de **sus propias instalaciones**.
Es un **operador de consola** con acceso solo a los módulos de gestión de instalaciones
(sin Copiloto IA ni Seguridad Logística).

> Todo se hace en **`/admin`** (hay que entrar con un usuario de rol `administrador`).
> El control de módulos por rol es la matriz rol → módulos (migraciones `0131`/`0132`):
> `roles.modulos = null` → sin restricción (ve todo); `array` → solo esos módulos.
> El menú y el acceso a cada pantalla se filtran por esto en `AppShell.tsx`.

---

## Paso 1 — Crear el rol (pestaña **Usuarios y roles → Roles**)

En **"Crear rol nuevo"**:

- **Clave:** `c5_instalaciones`
- **Nombre visible:** `C5 — Seguridad de instalaciones`
- Clic **Crear rol**.

Nace **restringido con 0 módulos** (los roles nuevos arrancan vacíos por diseño).
Aparece en la lista con la etiqueta `0 mód.`.

## Paso 2 — Asignar módulos al rol

Selecciona el rol en la lista de la izquierda. **Deja SIN marcar** "Sin restricción"
y palomea exactamente estas casillas (están agrupadas igual que en pantalla):

| Grupo (como se ve) | Casillas a marcar | href |
|---|---|---|
| **Panel de Información** | Panel Operativo | `/` |
| | Tablero de supervisores | `/supervisores` |
| **Central de Operaciones** | Central / Despacho | `/cad` |
| | Mapa Operativo | `/mapa-operacional` |
| | Videovigilancia | `/videovigilancia` |
| | Chats | `/chat` |
| | Directorio de autoridades | `/directorio` |
| | Evidencias | `/evidencias` |
| | Alerta general | `/alertas` |
| **Vigilancia en sitio** | Sitios | `/sitios` |
| | Puntos de control | `/puntos-control` |
| | Programar rondín | `/rondines/programados` |
| | Tareas | `/tareas` |
| | Bitácora de seguridad | `/rondines` |
| | Supervisión rondines | `/supervision` |
| | Rol de turnos | `/turnos` |
| **Control de Acceso** | Bitácora de accesos | `/accesos` |
| | Citas visitantes | `/citas-visitantes` |
| | Credenciales | `/credenciales` |
| | Zonas de control | `/zonas` |
| **Administración** | Guardias | `/personal` |
| | Unidades | `/patrullas` |
| | Armamento | `/armamento` |
| | Comunicación | `/comunicacion` |
| | Smartphones | `/bodycams` |
| | Otros equipos | `/otros` |
| | Auditoría | `/bitacora` |

**Total: 27 módulos.** Clic **Guardar módulos del rol**.

**Dejar SIN marcar** (quedan ocultos al cliente): todo **Seguridad logística**,
**Copiloto IA**, **Cumplimiento / Metas de SLA**, **Contratos / Tablero de contratos /
Clientes**, **Citas CEDIS**, **Proveedores**, **Reportes SLA** y todo **Configuración**.

> `/perfil` y `/buscar` siempre están disponibles aunque no se marquen.
> `/admin` y Configuración quedan fuera porque no se marcaron — correcto para una demo.

### Opcionales (según lo que se quiera lucir)

- Rol de turnos con horas: añade **Horas trabajadas** (`/reporte-horas`).

> **Zonas de control**, **Tablero de supervisores** y los **catálogos de recursos**
> (armamento, comunicación, otros equipos) ya están **dentro de los 27 módulos base**,
> alineado con `SGS-Modulos-y-Funciones-C5.md`.

## Paso 3 — Crear el usuario (pestaña **Usuarios**)

En **"Crear usuario nuevo"**:

- **Correo:** el de la demo (ej. `demo.c5@consultechseguridad.mx`)
- **Nombre:** `Operador C5 (Demo)`
- **Contraseña inicial:** mínimo 6 caracteres
- **Rol:** **C5 — Seguridad de instalaciones** (ya aparece en el desplegable)
- Clic **Crear usuario**.

La cuenta se crea **confirmada** y sirve para web y móvil. Déjalo
**"— Sin guardia —"** (el vínculo usuario ↔ guardia es solo para la app del guardia
en campo; un operador de consola no se liga a un elemento).

## Paso 4 — Primer acceso

- Entra a `sgs-two-phi.vercel.app` con ese correo/contraseña. En el **primer login se
  activa el 2FA**: ten a la mano una app de autenticación (Google Authenticator / Authy)
  para escanear el QR. Sin 2FA no se entra a las pantallas internas (requisito del sistema).
- Al entrar, el menú lateral mostrará **solo** los 27 módulos de arriba y aterrizará en
  el Panel Operativo.

## Paso 5 — Acotar los datos al cliente C5 (solo ve lo suyo)

El control de módulos (pasos 1–2) decide **qué pantallas** ve el rol; esto decide **qué
datos** ve dentro de ellas. Con la migración **`0133_demo_scope_cliente.sql`** aplicada,
un usuario con **cliente asignado** solo ve la información de **su** cliente/dependencia.

1. Pide al usuario correr la migración `supabase/migrations/0133_demo_scope_cliente.sql`
   en el SQL editor de Supabase.
2. Asigna el cliente C5 al usuario de demo (ajusta nombre del cliente y correo):

   ```sql
   update usuarios_perfil set cliente_id = (
     select id from clientes where razon_social ilike '%<CLIENTE C5>%' order by creado_en limit 1)
   where id = (select id from auth.users where email = '<correo_demo_c5>');
   ```

3. (Opcional) marca el **sitio principal** para el encuadre del mapa (Paso 6):

   ```sql
   update sitios set datos_adicionales = coalesce(datos_adicionales,'{}'::jsonb) || '{"principal":true}'::jsonb
   where id = '<id_del_sitio_principal>';
   ```

**Qué queda acotado** (solo datos del cliente asignado): Panel Operativo, Sitios, Puntos
de control, Zonas, Accesos, Citas de visitantes, Rol de turnos, Tareas, Rondines y el
Mapa Operativo. **Sin cliente asignado** (administrador, operador, etc.) se ve todo, como
siempre — el cambio **no afecta** a los demás usuarios.

> **Pendiente de esquema (no acotado aún):** Guardias (personal), Credenciales (por
> persona), CAD (`llamadas_cad`) y los dos contadores "dentro" del Panel no están ligados
> a un cliente en la base, así que podrían mostrar datos de otros. Para la demo, usa datos
> sembrados solo del cliente C5 en esas tablas, o pídeme extender el scoping (requiere
> agregarles una llave de cliente).

## Paso 6 — Mapa Operativo centrado en el sitio C5

Con el usuario acotado (Paso 5), el **Mapa Operativo** abre automáticamente **centrado en
el sitio principal** del cliente, con **zoom al límite de su geocerca** (usa
`radio_geofence_m` del sitio). Si hay varios sitios, toma el marcado con
`datos_adicionales.principal = true`; si no, el primero con coordenadas. Los demás usuarios
conservan su vista guardada.

---

## Para demostrar la app móvil del guardia

La app del guardia necesita un **usuario aparte** con rol `guardia`, **ligado a un elemento**
(columna "Guardia (app)" en Usuarios) y validado como bodycam-smartphone en Perfil
(`rpc_validar_bodycam`, id de dispositivo por `expo-application`).

---

*SGS — Sistema de Gestión de Seguridad · Guía interna de demostración (C5 / C4).*
