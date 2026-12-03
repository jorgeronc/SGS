-- 0135 · Corrige el acotamiento por cliente de TURNOS (rol de turnos)
--
-- Problema: la 0133 acotó `turnos` por `turnos.sitio_id`, pero desde el rework
-- 0058 el turno es una CABECERA (supervisor + fecha + franja) y `turnos.sitio_id`
-- quedó NULLABLE y normalmente NULL — el sitio vive en `turno_guardias` y
-- `turno_supervisores`. Con la política vieja, un usuario C5 no veía NINGÚN turno
-- (sitio_id NULL no coincide), así que tampoco aparecían sus guardias en el
-- despacho; el administrador sí los veía. (El admin tiene cliente NULL = sin
-- restricción.)
--
-- Arreglo: un turno es visible para el usuario acotado si está ligado a alguno de
-- SUS sitios por cualquiera de: la cabecera (legado), turno_guardias o
-- turno_supervisores. Helper security definer (ignora RLS para decidir visibilidad).

create or replace function fn_turno_visible_cliente(p_turno uuid)
returns boolean
language sql stable security definer set search_path = public as
$$
  select
    (select cliente_id from usuarios_perfil where id = auth.uid()) is null
    or exists (
      select 1 from turnos t
      where t.id = p_turno
        and t.sitio_id in (select id from sitios where cliente_id = (select cliente_id from usuarios_perfil where id = auth.uid()))
    )
    or exists (
      select 1 from turno_guardias tg
      where tg.turno_id = p_turno
        and tg.sitio_id in (select id from sitios where cliente_id = (select cliente_id from usuarios_perfil where id = auth.uid()))
    )
    or exists (
      select 1 from turno_supervisores ts
      where ts.turno_id = p_turno
        and ts.sitio_id in (select id from sitios where cliente_id = (select cliente_id from usuarios_perfil where id = auth.uid()))
    )
$$;

-- Reemplaza la política de turnos (antes acotaba por turnos.sitio_id, casi siempre NULL).
drop policy if exists scope_cli_turnos on turnos;
create policy scope_cli_turnos on turnos as restrictive for select to authenticated
  using ( fn_turno_visible_cliente(id) );

-- turno_guardias y turno_supervisores siguen acotados por su propio sitio_id
-- (turno_guardias ya en 0133). Agrega turno_supervisores por consistencia; solo
-- surte efecto si la tabla ya tiene RLS habilitado (0111), sin bloquear a nadie
-- por el escape de cliente NULL.
drop policy if exists scope_cli_turno_supervisores on turno_supervisores;
create policy scope_cli_turno_supervisores on turno_supervisores as restrictive for select to authenticated
  using ( fn_cliente_actual() is null or sitio_id in (select fn_sitios_cliente_actual()) );
