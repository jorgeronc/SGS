-- =====================================================================
-- 0138_turnos_scope_usuario.sql · SGS — Rol de turnos por usuario
--
-- Regla pedida: además del acotamiento por cliente (0136), el rol depende del
-- usuario que lo ve. Un SUPERVISOR solo ve los turnos de SUS sitios (donde es
-- supervisor) o los que él creó; un GUARDIA solo los turnos en que participa.
-- El mando (administrador, coordinador, operador) y cualquier usuario sin
-- personal ligado ven todo (dentro de su cliente, si están acotados).
--
-- Se implementa como SEGUNDA política RESTRICTIVE de SELECT sobre turnos, que se
-- combina (AND) con scope_cli_turnos (0136) y con las permisivas. Aditivo: no
-- toca inserción/edición ni el resto de tablas.
-- =====================================================================

-- Personal ligado a la cuenta actual (null si no tiene).
-- El puente cuenta<->personal es personal.usuario_id (0062/0112); la columna
-- usuarios_perfil.personal_id fue eliminada en 0112, no se usa.
create or replace function fn_personal_actual()
returns uuid language sql stable security definer set search_path = public as $$
  select id from personal where usuario_id = auth.uid() and estatus = 'activo' limit 1;
$$;
grant execute on function fn_personal_actual() to authenticated;

-- ¿El usuario actual puede ver este turno (acotamiento por rol/participación)?
create or replace function fn_turno_visible_usuario(p_turno uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  v_rol text;
  v_pers uuid;
begin
  v_rol := coalesce(fn_rol_actual(), '');

  -- Mando y roles que arman/operan el rol: ven todo (lo del cliente lo filtra 0136).
  if v_rol in ('administrador','coordinador','operador','investigador') then
    return true;
  end if;

  v_pers := fn_personal_actual();
  -- Sin personal ligado: no se puede acotar por participación -> no restringe aquí.
  if v_pers is null then
    return true;
  end if;

  -- Supervisor / guardia: solo turnos donde participa o que creó.
  return
    (select creado_por from turnos where id = p_turno) = auth.uid()
    or exists (select 1 from turno_supervisores ts
                where ts.turno_id = p_turno and ts.supervisor_personal_id = v_pers and ts.estatus = 'activo')
    or exists (select 1 from turno_guardias tg
                where tg.turno_id = p_turno and tg.personal_id = v_pers and tg.estatus = 'activo');
end $$;
grant execute on function fn_turno_visible_usuario(uuid) to authenticated;

drop policy if exists scope_usr_turnos on turnos;
create policy scope_usr_turnos on turnos as restrictive for select to authenticated
  using ( fn_turno_visible_usuario(id) );

-- turno_guardias y turno_supervisores: el supervisor solo ve las filas de SUS
-- sitios/turnos. Reutiliza la misma visibilidad del turno padre.
drop policy if exists scope_usr_turno_guardias on turno_guardias;
create policy scope_usr_turno_guardias on turno_guardias as restrictive for select to authenticated
  using ( fn_turno_visible_usuario(turno_id) );

drop policy if exists scope_usr_turno_sup on turno_supervisores;
create policy scope_usr_turno_sup on turno_supervisores as restrictive for select to authenticated
  using ( fn_turno_visible_usuario(turno_id) );
