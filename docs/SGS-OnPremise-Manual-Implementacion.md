# SGS — Manual de Implementación On-Premise

**Sistema de Gestión de Seguridad (seguridad privada)**
*Runbook* de instalación y puesta en marcha en infraestructura del cliente
Dos variantes de backend · Frontend web · App móvil · Puesta en marcha · Verificación

**Versión 1.0 · Diciembre 2026**

> Complementa a `SGS-OnPremise-Arquitectura-Seguridad.md` (ese documento **justifica** la arquitectura y responde a TI; **este** es el instructivo paso a paso para **instalar y arrancar**). El esquema SQL y el código son los mismos que en la nube; solo cambia dónde vive la infraestructura.

---

## 0. Las dos variantes

| | **Variante A — Supabase autohospedado (Docker)** | **Variante B — Supabase gestionado (proyecto dedicado del cliente)** |
|---|---|---|
| Qué es | Toda la plataforma (Postgres, Auth, Storage, Realtime, Edge Functions, API gateway) corre en servidores del cliente, en contenedores Docker | Un **proyecto Supabase dedicado** bajo la cuenta/región del cliente (nube de Supabase o BYOC empresarial); el cliente es dueño del proyecto |
| Soberanía de datos | Total (puede ser aislado de internet) | Alta (datos en el proyecto del cliente, su región/jurisdicción) |
| Carga operativa de TI | Alta (actualizan y respaldan ellos) | Baja (Supabase opera la plataforma) |
| Herramienta de despliegue | `docker compose` + `psql` + contenedor `edge-runtime` | CLI `supabase` + dashboard (`functions deploy`) |
| Ideal para | C5/C4 con exigencia de aislamiento o licitación de infraestructura propia | Cliente que quiere soberanía sin operar la plataforma |

Las capas **Frontend (web)** y **Móvil** se instalan **igual** en ambas (§6 y §7). Solo cambia el **backend** (§4 vs §5).

---

## 1. Componentes a desplegar

- **Base de datos + plataforma:** Postgres con el esquema SGS (**132 migraciones**, `0001`→`0132`), Auth (correo+contraseña+2FA), Storage (buckets de evidencia/video), Realtime y **6 Edge Functions** (Deno).
- **Frontend web:** Next.js 14 (carpeta `frontend/`), la Central de Operaciones.
- **App móvil:** Expo/React Native (Android), build con EAS.
- **Edge Functions:** `crear_usuario`, `copiloto`, `enviar_push`, `indexar-ia`, `buscar-ia`, `camara_vista`.

---

## 2. Prerrequisitos (ambas variantes)

**Servidor (backend):**
- Linux x86-64 (Ubuntu 22.04+ / RHEL 9 recomendado), 4 vCPU / 16 GB RAM / 100 GB SSD como piso (ver requisitos en el documento de arquitectura).
- Docker Engine 24+ y Docker Compose v2 (solo Variante A).
- `psql` (cliente de PostgreSQL 15+).
- `git`.

**Estación de despliegue (quien instala):**
- Node.js 20 LTS + npm.
- CLI de Supabase: `npm i -g supabase` (o `npx supabase`).
- Acceso al repositorio `jorgeronc/SGS`.

**Decisiones previas con el cliente:**
- Dominios internos: p. ej. `sgs.midependencia.gob.mx` (web) y `api-sgs.midependencia.gob.mx` (backend).
- Certificados TLS (CA interna o pública).
- Política de salida a internet (ver §9 — hay funciones que requieren egress; en modo aislado se desactivan).

```bash
git clone https://github.com/jorgeronc/SGS.git
cd SGS
```

---

## 3. Llaves y secretos (inventario)

Reúnelos **antes** de empezar. Nunca se comitean al repo.

| Secreto | Dónde se usa | Obligatorio | Notas |
|---|---|---|---|
| `POSTGRES_PASSWORD` | Postgres (Variante A) | A | Lo defines tú |
| `JWT_SECRET` | Auth/GoTrue (Variante A) | A | 32+ chars aleatorios |
| `ANON_KEY` / `SERVICE_ROLE_KEY` | API (firmadas con `JWT_SECRET`) | A | Se generan (ver §4) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Frontend + Móvil | Sí | Pública por diseño (viaja al navegador/app) |
| `SUPABASE_SERVICE_ROLE_KEY` | Edge Functions | Sí | **Secreta** — nunca al frontend |
| `PUSH_SECRET` | `enviar_push` + tabla `app_secretos` | Push | El trigger de BD manda `x-push-secret`; debe coincidir con el env de la función |
| `ANTHROPIC_API_KEY` | `copiloto` | Si se usa IA | Modelo `claude-opus-4-8`; requiere egress |
| `WINDY_API_KEY` | `camara_vista` | Si aplica | Proveedor de vista de cámara; requiere egress |
| `NEXT_PUBLIC_LOCATIONIQ_KEY` / `EXPO_PUBLIC_LOCATIONIQ_KEY` | Mapas (geocodificación) | Mapas | LocationIQ; OSM como fallback |
| `EXPO_PUBLIC_TOMTOM_API_KEY` | Ruteo de despacho (móvil) | Ruteo | Solo app móvil |
| `NEXT_PUBLIC_TURN_URL` / `_USERNAME` / `_CREDENTIAL` y `EXPO_PUBLIC_TURN_*` | Video en vivo (WebRTC) | Video en vivo | Servidor TURN (Metered o self-host coturn) |
| `NEXT_PUBLIC_PMTILES_URL` | Mapa base offline (opcional) | No | Tiles self-host |

> **Regla:** la `anon`/publishable key es pública; la `service_role` es secreta y solo vive en el backend/Edge Functions.

---

## 4. Variante A — Supabase autohospedado con Docker

### 4.1 Levantar la plataforma

Supabase publica un stack de autohospedaje con Docker Compose. Úsalo como base:

```bash
# En el servidor del cliente
git clone --depth 1 https://github.com/supabase/supabase
cd supabase/docker
cp .env.example .env
```

Edita `.env` con valores propios (mínimo):
- `POSTGRES_PASSWORD` — contraseña fuerte.
- `JWT_SECRET` — 32+ caracteres aleatorios.
- `ANON_KEY` y `SERVICE_ROLE_KEY` — genéralas firmadas con tu `JWT_SECRET` (herramienta de llaves de Supabase / dashboard de generación).
- `SITE_URL` — la URL interna del frontend (p. ej. `https://sgs.midependencia.gob.mx`).
- `API_EXTERNAL_URL` / `SUPABASE_PUBLIC_URL` — la URL interna del backend.
- `SMTP_*` — servidor de correo interno (para recuperación/alta si lo activas).

```bash
docker compose pull
docker compose up -d
docker compose ps        # todos los servicios en healthy
```

Esto te da Postgres (5432), API REST/Realtime (Kong, 8000), Auth, Storage y Studio.

### 4.2 Aplicar el esquema (132 migraciones, en orden)

Las migraciones viven en `supabase/migrations/` del repo SGS y se aplican **en orden numérico** (`0001`→`0132`).

**Paso obligatorio previo — reapuntar el endpoint de push.** Siete triggers de BD (`fn_push_*`, en las migraciones `0035/0036/0037/0046/0049/0118/0124`) traen la URL de `enviar_push` **hardcodeada al proyecto de nube**. Reemplázala por el backend interno del cliente **antes** de aplicar las migraciones:

```bash
cd /ruta/a/SGS
grep -rl 'rdyjjfbehjfggpldmmur.supabase.co' supabase/migrations/ \
  | xargs sed -i 's#https://rdyjjfbehjfggpldmmur.supabase.co#https://api-sgs.midependencia.gob.mx#g'
```

Luego aplica el esquema contra el Postgres del stack:

```bash
cd /ruta/a/SGS
export PGHOST=localhost PGPORT=5432 PGUSER=postgres PGDATABASE=postgres
export PGPASSWORD='<POSTGRES_PASSWORD>'

for f in $(ls supabase/migrations/*.sql | sort); do
  echo ">> aplicando $f"
  psql -v ON_ERROR_STOP=1 -f "$f" || { echo "FALLÓ en $f"; break; }
done
```

> Se aplican **todas** las migraciones del fork (por eso existen tablas de los módulos policiales **dormidos**); es correcto y esperado. No borrar ni reactivar esos módulos.

Verifica que no hubo errores y que existen objetos clave:

```bash
psql -c "select count(*) from pg_tables where schemaname='public';"
psql -c "select proname from pg_proc where proname in
  ('fn_asignar_folio','fn_bloquear_delete','rpc_cancelar_registro','rpc_crear_rol');"
```

### 4.3 Edge Functions (contenedor edge-runtime)

En autohospedaje las funciones **no** se publican con `functions deploy`: se **sirven desde el contenedor `edge-runtime`** montando la carpeta de funciones.

1. Copia las funciones del repo al volumen de funciones del stack:
   ```bash
   cp -r /ruta/a/SGS/supabase/functions/* /ruta/a/supabase/docker/volumes/functions/
   ```
2. Define los secretos de las funciones en el `.env` del stack (los lee el `edge-runtime`): `ANTHROPIC_API_KEY`, `PUSH_SECRET`, `WINDY_API_KEY`. `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` ya las inyecta el stack.
3. Reinicia el runtime de funciones:
   ```bash
   docker compose restart edge-runtime
   ```
4. **`enviar_push`** se autoriza con el secreto compartido `x-push-secret` (lo manda el trigger de BD), **no** con JWT de usuario: asegúrate de que su ruta no exija JWT en tu gateway. Las demás (p. ej. `crear_usuario`) sí operan con sesión de admin.

### 4.4 Secreto de push en la BD

El trigger de notificaciones lee el secreto compartido de la tabla `app_secretos`. Debe **coincidir** con `PUSH_SECRET` del `edge-runtime`:

```sql
-- Mismo valor que PUSH_SECRET del contenedor de funciones
insert into app_secretos (clave, valor) values ('push_secret', '<PUSH_SECRET>')
on conflict (clave) do update set valor = excluded.valor, actualizado_en = now();
```

> La clave es exactamente `push_secret` (la leen los triggers `fn_push_*`). Con el reapuntar del endpoint (§4.2) ya hecho, el push queda dirigido al backend interno.

➡️ Continúa en **§6 (Frontend)**.

---

## 5. Variante B — Supabase gestionado (proyecto dedicado del cliente)

El cliente crea un **proyecto Supabase propio** (en su región/cuenta). Tú despliegas el esquema y las funciones con el CLI.

### 5.1 Enlazar el proyecto

```bash
cd /ruta/a/SGS
npx supabase login
npx supabase link --project-ref <REF_DEL_PROYECTO_DEL_CLIENTE>
```

### 5.2 Aplicar el esquema

**Primero** aplica el reapuntar del endpoint de push de §4.2 (el `sed` que reemplaza la URL de nube por el backend del cliente); si no, los triggers seguirían llamando al proyecto de nube.

Opción recomendada (reproducible), igual que en §4.2 pero contra la cadena de conexión del proyecto (Project Settings → Database → Connection string, usuario `postgres`):

```bash
export PGHOST=<host>.supabase.co PGPORT=5432 PGUSER=postgres PGDATABASE=postgres
export PGPASSWORD='<DB_PASSWORD>'
for f in $(ls supabase/migrations/*.sql | sort); do
  echo ">> $f"; psql -v ON_ERROR_STOP=1 -f "$f" || { echo "FALLÓ en $f"; break; }
done
```

> Alternativa operativa (como en la nube actual): pegar cada archivo en orden en el **SQL Editor** del dashboard. El `for` con `psql` es preferible porque garantiza el orden y se detiene al primer error.

### 5.3 Desplegar las Edge Functions

```bash
npx supabase functions deploy crear_usuario
npx supabase functions deploy copiloto
npx supabase functions deploy indexar-ia
npx supabase functions deploy buscar-ia
npx supabase functions deploy camara_vista
npx supabase functions deploy enviar_push --no-verify-jwt   # la llama un trigger de BD, no un usuario
```

Configura los secretos del proyecto:

```bash
npx supabase secrets set PUSH_SECRET='<...>' ANTHROPIC_API_KEY='<...>' WINDY_API_KEY='<...>'
# SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY ya están inyectadas por la plataforma
```

Y el secreto de push en la BD (igual que §4.4):

```sql
insert into app_secretos (clave, valor) values ('push_secret', '<PUSH_SECRET>')
on conflict (clave) do update set valor = excluded.valor, actualizado_en = now();
```

➡️ Continúa en **§6 (Frontend)**.

---

## 6. Frontend web (Next.js) — ambas variantes

1. Variables de entorno (`frontend/.env.local` o las del servidor/orquestador):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://api-sgs.midependencia.gob.mx   # backend interno
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon_key>
   # Opcionales según módulos activos:
   NEXT_PUBLIC_LOCATIONIQ_KEY=<...>
   NEXT_PUBLIC_TURN_URL=<...>
   NEXT_PUBLIC_TURN_USERNAME=<...>
   NEXT_PUBLIC_TURN_CREDENTIAL=<...>
   NEXT_PUBLIC_PMTILES_URL=<...>
   ```
2. Build y arranque:
   ```bash
   cd frontend
   npm ci
   npm run build
   npm run start -- -p 3100     # o detrás de un gestor de procesos
   ```
   Alternativa: contenerizar (Node 20) o servir detrás de Nginx/IIS como reverse-proxy con TLS.
3. Reverse-proxy TLS (ejemplo conceptual): `sgs.midependencia.gob.mx` → `127.0.0.1:3100`; `api-sgs...` → gateway de Supabase (8000). Cierra todo lo demás por firewall.
4. En Auth (Studio/dashboard → Authentication → URL Configuration): **Site URL** y **Redirect URLs** = la URL interna del frontend.

---

## 7. App móvil (Expo / Android) — ambas variantes

La app apunta al backend del cliente por **EAS environments** (no por `eas.json`):

```bash
cd mobile
npx expo install --fix
eas env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL  --value "https://api-sgs.midependencia.gob.mx"
eas env:create --environment preview --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "<anon_key>"
# Según módulos: EXPO_PUBLIC_LOCATIONIQ_KEY, EXPO_PUBLIC_TOMTOM_API_KEY, EXPO_PUBLIC_TURN_*
eas build --profile preview --platform android   # genera el APK instalable
```

- **Push (FCM):** requiere `google-services.json` en `app.json` y la cuenta de servicio FCM V1 en credenciales de EAS. El push viaja por FCM/Expo (egress a internet; ver §9).
- Verificación local de código RN: `npx tsc --noEmit`.
- Distribución del APK: MDM interno o enlace/QR de EAS.

---

## 8. Puesta en marcha (bootstrap del primer administrador)

`crear_usuario` exige un **admin** que lo invoque, así que el **primer** administrador se siembra a mano:

1. Crea el usuario en Auth (Studio → Authentication → Add user, correo+contraseña; o por SQL/`auth.admin`).
2. Asígnale rol administrador en su perfil:
   ```sql
   update usuarios_perfil set rol = 'administrador'
   where id = (select id from auth.users where email = '<correo_admin>');
   ```
3. Primer login web: se activa el **2FA (TOTP)** — escanear el QR con una app de autenticación. A partir de ahí, ese admin crea los demás usuarios y roles desde **`/admin`** (ver `SGS-Demo-C5-Setup.md` para el flujo de roles por módulo).
4. (Opcional, IA) Construir el índice RAG una vez:
   ```bash
   curl -X POST "<BACKEND>/functions/v1/indexar-ia" \
     -H "Authorization: Bearer <SERVICE_ROLE_O_JWT_ADMIN>" \
     -H "Content-Type: application/json" -d '{}'
   ```

---

## 9. Dependencias que requieren salida a internet (modo aislado)

Si el despliegue es **aislado**, estas funciones necesitan egress controlado o se **desactivan** (son módulos):

| Función | Servicio externo | Si no hay egress |
|---|---|---|
| Push a móviles | FCM / Expo | Sin notificaciones push (la app sigue consultando) |
| Copiloto IA | Anthropic | Desactivar Copiloto |
| Vista de cámara (`camara_vista`) | Proveedor (`WINDY_API_KEY`) | Usar VMS local (ISS SecurOS) sin esa función |
| Mapas / geocodificación | LocationIQ / TomTom | Usar OSM/tiles self-host (`PMTILES_URL`) |
| Video en vivo (WebRTC) | TURN (Metered) | Desplegar **coturn** interno y apuntar `TURN_*` ahí |
| Embeddings RAG | — (gte-small dentro de Supabase) | Sin dependencia externa |

> Define en el firewall una allow-list por host para solo lo que el cliente autorice. Ver `SGS-OnPremise-Arquitectura-Seguridad.md` §6.

---

## 10. Verificación (pruebas de humo)

1. **Salud del backend:** `docker compose ps` (A) o estado del proyecto (B); `psql` responde.
2. **Login web + 2FA:** el admin entra; tras la contraseña se pide el 2FA y **el menú aparece solo después** de validar el código (comportamiento esperado).
3. **RBAC:** crear un rol restringido y un usuario; confirmar que ve solo sus módulos.
4. **WORM/folios:** crear un registro (p. ej. una tarea) → se asigna folio automático; intentar borrarlo → bloqueado; cancelarlo por `rpc_cancelar_registro`.
5. **Realtime:** abrir CAD y ver el indicador "EN VIVO" y cambios de estado en tiempo real.
6. **Storage:** subir una evidencia (foto) y recuperarla.
7. **Móvil:** instalar el APK, iniciar sesión, levantar un incidente con foto/GPS; (si hay push) recibir una notificación.
8. **Push end-to-end:** asignar un despacho/tarea y confirmar la llegada (requiere §4.4/§5 y egress FCM).

---

## 11. Respaldo y recuperación

- **Base de datos:** respaldo lógico diario `pg_dump` (+ PITR/WAL si el cliente lo exige). Variante B: respaldos gestionados por Supabase + export propio.
- **Storage (evidencia/video):** respaldo del volumen de objetos (A) o del bucket (B). Es material probatorio: tratar con cadena de custodia.
- **Secretos:** resguardar `JWT_SECRET`, `service_role`, `PUSH_SECRET` en bóveda; su pérdida invalida sesiones/firmas.
- **Prueba de restauración:** restaurar en un entorno aparte y repetir §10 cada trimestre.

---

## 12. Actualizaciones

1. `git pull` del repo SGS.
2. Aplicar **solo las migraciones nuevas** (las de numeral mayor al último aplicado), en orden, con el mismo `for`/`psql`.
3. Redeploy de funciones que cambiaron (A: copiar a `volumes/functions` + `restart edge-runtime`; B: `functions deploy <nombre>`).
4. Rebuild del frontend (`npm ci && npm run build && start`) y, si cambió el móvil, nuevo **EAS build**.
5. Repetir las pruebas de humo (§10). Ventana de mantenimiento pactada con el cliente.

---

## 13. Problemas comunes

| Síntoma | Causa probable | Acción |
|---|---|---|
| `next build` falla por `supabaseUrl is required` | Faltan `NEXT_PUBLIC_SUPABASE_*` al construir | Definir las env antes del build |
| Login entra pero las pantallas quedan vacías | Falta aplicar migraciones / RLS, o `anon key` equivocada | Revisar §4.2/§5.2 y la llave |
| Push no llega | `app_secretos.push_secret` ≠ `PUSH_SECRET`, o sin egress FCM | Igualar secretos (§4.4) y revisar firewall |
| `enviar_push` responde 401 al trigger | La función exige JWT | Servirla sin verificación de JWT (`--no-verify-jwt` / gateway) |
| Una migración falla a medio camino | Orden alterado o correr dos veces objetos no idempotentes | Restaurar respaldo y reaplicar desde el punto correcto |
| Copiloto no responde | Falta `ANTHROPIC_API_KEY` o egress | Configurar secreto/egress, o desactivar el módulo |

---

## 14. Responsabilidades (resumen)

- **Cliente/TI:** servidores, red/TLS/firewall, egress autorizado, respaldos y su prueba, gestión de identidades, cuentas de FCM/EAS si usa push.
- **Proveedor (SGS):** entrega del código y migraciones, guía de despliegue, soporte/actualizaciones (AMS), y la configuración inicial acordada.
- Detalle en `SGS-OnPremise-Arquitectura-Seguridad.md` §10.

---

*SGS — Sistema de Gestión de Seguridad · Manual de Implementación On-Premise · v1.0 · Diciembre 2026.*
