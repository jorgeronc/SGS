-- 0133 · Acotar por "cliente asignado" (scoping de datos para demo C5)
--
-- Objetivo: un usuario de consola (p. ej. el usuario de demostración C5) solo ve
-- la información de SU cliente/dependencia. Se implementa con políticas RLS
-- RESTRICTIVE de SELECT que se combinan (AND) con las permisivas existentes.
--
-- Clave de diseño — NO rompe a nadie más:
--   * Se agrega usuarios_perfil.cliente_id (NULL por defecto).
--   * fn_cliente_actual() devuelve ese cliente_id, o NULL si no tiene.
--   * Cada política lleva el escape:  fn_cliente_actual() IS NULL OR <scope>.
--     => administrador, operador, guardia y cualquier usuario SIN cliente
--        asignado (cliente_id NULL) pasan sin restricción, igual que hoy.
--   * Solo restringe LECTURA (for select). Inserciones/updates no se tocan.
--
-- Para activar en el usuario de demo (correr aparte, ver docs/SGS-Demo-C5-Setup.md):
--   update usuarios_perfil set cliente_id = (
--     select id from clientes where razon_social ilike '%<NOMBRE DEL CLIENTE C5>%' limit 1)
--   where id = (select id from auth.users where email = '<correo_demo_c5>');
--
-- Tablas acotadas (tienen cliente_id o sitio_id):
--   clientes, sitios, puntos_control, zonas, accesos, citas_visitantes,
--   turnos, turno_guardias, tareas, rondines (vía punto_control -> sitio).
-- NO acotadas por falta de llave de cliente en el esquema (se documenta):
--   personal (guardias), credenciales (por persona), llamadas_cad (CAD),
--   evidencias, y las vistas v_personas_dentro / v_vehiculos_dentro del Panel.

-- 1) Columna de cliente asignado -------------------------------------------
alter table usuarios_perfil
  add column if not exists cliente_id uuid references clientes(id);
comment on column usuarios_perfil.cliente_id is
  'Cliente/dependencia al que queda acotado el usuario de consola (NULL = ve todo). Base del scoping RLS 0133.';

-- 2) Helpers (security definer: leen sin verse afectados por las políticas) --
create or replace function fn_cliente_actual()
returns uuid
language sql stable security definer set search_path = public as
$$ select cliente_id from usuarios_perfil where id = auth.uid() $$;

create or replace function fn_sitios_cliente_actual()
returns setof uuid
language sql stable security definer set search_path = public as
$$ select id from sitios
   where cliente_id = (select cliente_id from usuarios_perfil where id = auth.uid()) $$;

-- 3) Políticas RESTRICTIVE de SELECT ---------------------------------------
-- clientes: solo su propia ficha de cliente.
drop policy if exists scope_cli_clientes on clientes;
create policy scope_cli_clientes on clientes as restrictive for select to authenticated
  using ( fn_cliente_actual() is null or id = fn_cliente_actual() );

-- sitios: los de su cliente.
drop policy if exists scope_cli_sitios on sitios;
create policy scope_cli_sitios on sitios as restrictive for select to authenticated
  using ( fn_cliente_actual() is null or cliente_id = fn_cliente_actual() );

-- puntos_control: por sitio de su cliente.
drop policy if exists scope_cli_puntos on puntos_control;
create policy scope_cli_puntos on puntos_control as restrictive for select to authenticated
  using ( fn_cliente_actual() is null or sitio_id in (select fn_sitios_cliente_actual()) );

-- zonas: por sitio de su cliente.
drop policy if exists scope_cli_zonas on zonas;
create policy scope_cli_zonas on zonas as restrictive for select to authenticated
  using ( fn_cliente_actual() is null or sitio_id in (select fn_sitios_cliente_actual()) );

-- accesos: por sitio de su cliente.
drop policy if exists scope_cli_accesos on accesos;
create policy scope_cli_accesos on accesos as restrictive for select to authenticated
  using ( fn_cliente_actual() is null or sitio_id in (select fn_sitios_cliente_actual()) );

-- citas_visitantes: por sitio de su cliente.
drop policy if exists scope_cli_citas_vis on citas_visitantes;
create policy scope_cli_citas_vis on citas_visitantes as restrictive for select to authenticated
  using ( fn_cliente_actual() is null or sitio_id in (select fn_sitios_cliente_actual()) );

-- turnos: por sitio de su cliente.
drop policy if exists scope_cli_turnos on turnos;
create policy scope_cli_turnos on turnos as restrictive for select to authenticated
  using ( fn_cliente_actual() is null or sitio_id in (select fn_sitios_cliente_actual()) );

-- turno_guardias: por sitio de su cliente.
drop policy if exists scope_cli_turno_guardias on turno_guardias;
create policy scope_cli_turno_guardias on turno_guardias as restrictive for select to authenticated
  using ( fn_cliente_actual() is null or sitio_id in (select fn_sitios_cliente_actual()) );

-- tareas: por sitio de su cliente.
drop policy if exists scope_cli_tareas on tareas;
create policy scope_cli_tareas on tareas as restrictive for select to authenticated
  using ( fn_cliente_actual() is null or sitio_id in (select fn_sitios_cliente_actual()) );

-- rondines: por punto de control -> sitio de su cliente.
drop policy if exists scope_cli_rondines on rondines;
create policy scope_cli_rondines on rondines as restrictive for select to authenticated
  using ( fn_cliente_actual() is null
          or punto_id in (select id from puntos_control
                          where sitio_id in (select fn_sitios_cliente_actual())) );

-- Nota: las políticas RESTRICTIVE solo surten efecto donde RLS ya está habilitado
-- (todas estas tablas lo tienen desde sus migraciones). Si en el futuro se desea
-- acotar también personal/credenciales/llamadas_cad, requiere agregarles una
-- llave de cliente (fase posterior), no solo una política.
