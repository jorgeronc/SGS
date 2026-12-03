-- 0136 · Acotamiento de TURNOS por cliente, lógica mono-tenant (C5)
--
-- Contexto: un centro C5 es de UN solo cliente (el sistema es solo suyo; no lo
-- administra una empresa de seguridad con varios clientes). En el demo, en cambio,
-- la BD está compartida y los turnos de prueba quedaron con el sitio C5, por lo que
-- el acotamiento por turnos.sitio_id (0133) o por "toca al C5" (0135) mostraba
-- turnos ajenos al usuario C5.
--
-- Regla correcta (lo que pidió el negocio): el usuario C5 ve un turno si
--   (a) es administrador / sin cliente asignado (ve todo), o
--   (b) lo CREÓ un usuario de su mismo cliente, o
--   (c) su roster es EXCLUSIVO de sus sitios (tiene filas en sus sitios y NINGUNA
--       en sitios de otros clientes).
-- Si el turno tiene guardias/supervisores de OTROS sitios, o lo creó alguien de otro
-- cliente, el usuario C5 NO lo ve.

-- Quién creó el turno (para la regla (b)). default auth.uid(): lo captura el insert
-- automáticamente, sin cambiar el frontend. Las filas viejas quedan en NULL (se
-- evalúan por la regla (c) o quedan ocultas para usuarios acotados).
alter table turnos add column if not exists creado_por uuid references auth.users(id) default auth.uid();
comment on column turnos.creado_por is 'Usuario que creó el turno (default auth.uid()). Base del acotamiento por cliente (C5 mono-tenant).';

create or replace function fn_turno_visible_cliente(p_turno uuid)
returns boolean
language sql stable security definer set search_path = public as
$$
  select
    -- (a) admin / sin cliente: ve todo
    fn_cliente_actual() is null
    -- (b) lo creó un usuario del mismo cliente
    or (select cliente_id from usuarios_perfil where id = (select creado_por from turnos where id = p_turno)) = fn_cliente_actual()
    -- (c) roster exclusivo de los sitios del cliente actual
    or (
         (
           exists (select 1 from turno_guardias g     where g.turno_id = p_turno and g.sitio_id in (select fn_sitios_cliente_actual()))
           or exists (select 1 from turno_supervisores s where s.turno_id = p_turno and s.sitio_id in (select fn_sitios_cliente_actual()))
         )
         and not exists (select 1 from turno_guardias g2     where g2.turno_id = p_turno and g2.sitio_id is not null and g2.sitio_id not in (select fn_sitios_cliente_actual()))
         and not exists (select 1 from turno_supervisores s2 where s2.turno_id = p_turno and s2.sitio_id is not null and s2.sitio_id not in (select fn_sitios_cliente_actual()))
       )
$$;

-- La política (0135) ya usa fn_turno_visible_cliente(id); se re-crea por idempotencia.
drop policy if exists scope_cli_turnos on turnos;
create policy scope_cli_turnos on turnos as restrictive for select to authenticated
  using ( fn_turno_visible_cliente(id) );
