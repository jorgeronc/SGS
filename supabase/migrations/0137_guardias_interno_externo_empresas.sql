-- =====================================================================
-- 0137_guardias_interno_externo_empresas.sql · SGS — Rol de turnos
--   por contrato/sitio con guardias INTERNOS y EXTERNOS.
--
-- Objetivo (lo que pidió el negocio):
--   El módulo lo usa (a) una empresa de seguridad con VARIOS contratos/sitios
--   y (b) una empresa que cuida sus PROPIAS instalaciones (uno o varios sitios).
--   El rol de turnos se arma en función de los CONTRATOS (ya existe la dotación
--   contractual, 0127) y de los GUARDIAS que corresponden a ese SITIO.
--
--   Un guardia es INTERNO (empleado de la casa) o EXTERNO (de una empresa de
--   seguridad externa). Las empresas externas se dan de alta en un catálogo y
--   se asignan a uno o varios sitios. El "pool" de guardias disponibles para un
--   sitio = internos + externos de las empresas asignadas a ese sitio; o solo
--   los de la empresa EXCLUSIVA si el sitio se marca exclusivo (p. ej. una planta
--   que contrata a una empresa de seguridad local, exclusiva para ese sitio).
--
-- Cambios (aditivos, no rompen nada):
--   1) Tabla empresas_seguridad (catálogo externas): WORM + folio ES + bitácora + RLS.
--   2) personal += tipo_contratacion ('interno'|'externo') + empresa_seguridad_id.
--      Check de coherencia: externo => con empresa; interno => sin empresa.
--   3) Tabla empresa_sitios (empresa <-> sitio, con bandera 'exclusivo').
--   4) rpc_cancelar_registro += 'empresas_seguridad' y 'empresa_sitios'.
--   5) Helpers de elegibilidad por sitio.
--   6) rpc_guardias_disponibles_sitio(p_turno, p_sitio): pool filtrado por sitio.
--      rpc_guardias_disponibles(p_turno) se conserva (compat) y ahora también
--      devuelve tipo_contratacion y empresa para pintar la lista.
-- =====================================================================

-- 1) Catálogo de empresas de seguridad externas ------------------------
create table if not exists empresas_seguridad (
  id                  uuid primary key default gen_random_uuid(),
  folio               text,
  razon_social        text not null,
  rfc                 text,
  registro_autoridad  text,                 -- nº de registro ante la autoridad (DGSP, etc.)
  contacto_nombre     text,
  contacto_tel        text,
  contacto_correo     text,
  domicilio           text,
  notas               text,
  datos_adicionales   jsonb default '{}'::jsonb,
  estatus             text not null default 'activo' check (estatus in ('activo','cancelado')),
  cancelado_en        timestamptz,
  motivo_cancelacion  text,
  creado_en           timestamptz not null default now(),
  actualizado_en      timestamptz not null default now()
);
comment on table empresas_seguridad is 'Catálogo de empresas de seguridad EXTERNAS. Un guardia externo pertenece a una de estas; se asignan a sitios vía empresa_sitios.';

-- WORM + folio (ES) + bitácora + RLS (mismo patrón transversal).
insert into foliadores (modulo, nombre, iniciales)
  values ('empresas_seguridad','Empresas de seguridad','ES')
  on conflict (modulo) do nothing;
drop trigger if exists trg_folio_empresas_seguridad on empresas_seguridad;
create trigger trg_folio_empresas_seguridad before insert on empresas_seguridad
  for each row execute function fn_asignar_folio();

drop trigger if exists trg_no_delete_empresas_seguridad on empresas_seguridad;
create trigger trg_no_delete_empresas_seguridad before delete on empresas_seguridad
  for each row execute function fn_bloquear_delete();
revoke delete on empresas_seguridad from authenticated, anon;

drop trigger if exists trg_auditoria_empresas_seguridad on empresas_seguridad;
create trigger trg_auditoria_empresas_seguridad after insert or update on empresas_seguridad
  for each row execute function fn_bitacora_generica();

alter table empresas_seguridad enable row level security;
drop policy if exists sel_empresas_seguridad on empresas_seguridad;
create policy sel_empresas_seguridad on empresas_seguridad for select to authenticated
  using (estatus = 'activo' or fn_rol_actual() in ('supervisor','investigador','administrador','coordinador','operador'));
drop policy if exists ins_empresas_seguridad on empresas_seguridad;
create policy ins_empresas_seguridad on empresas_seguridad for insert to authenticated
  with check (coalesce(fn_rol_actual(),'') in ('administrador','coordinador','operador'));
drop policy if exists upd_empresas_seguridad on empresas_seguridad;
create policy upd_empresas_seguridad on empresas_seguridad for update to authenticated
  using (coalesce(fn_rol_actual(),'') in ('administrador','coordinador','operador'))
  with check (coalesce(fn_rol_actual(),'') in ('administrador','coordinador','operador'));

-- 2) Guardia: interno / externo + empresa ------------------------------
alter table personal add column if not exists tipo_contratacion text not null default 'interno';
alter table personal drop constraint if exists personal_tipo_contratacion_check;
alter table personal add constraint personal_tipo_contratacion_check
  check (tipo_contratacion in ('interno','externo'));
alter table personal add column if not exists empresa_seguridad_id uuid references empresas_seguridad(id);
comment on column personal.tipo_contratacion is 'interno = empleado de la casa; externo = guardia de una empresa de seguridad externa.';
comment on column personal.empresa_seguridad_id is 'Empresa externa a la que pertenece el guardia (solo si tipo_contratacion = externo).';

-- Coherencia: externo => con empresa; interno => sin empresa.
alter table personal drop constraint if exists personal_empresa_coherencia_check;
alter table personal add constraint personal_empresa_coherencia_check
  check (
    (tipo_contratacion = 'externo' and empresa_seguridad_id is not null)
    or (tipo_contratacion = 'interno' and empresa_seguridad_id is null)
  );
create index if not exists idx_personal_empresa on personal(empresa_seguridad_id);

-- 3) Empresa externa <-> sitio(s) --------------------------------------
create table if not exists empresa_sitios (
  id                    uuid primary key default gen_random_uuid(),
  empresa_seguridad_id  uuid not null references empresas_seguridad(id),
  sitio_id              uuid not null references sitios(id),
  exclusivo             boolean not null default false,  -- la empresa es proveedor EXCLUSIVO del sitio
  notas                 text,
  estatus               text not null default 'activo' check (estatus in ('activo','cancelado')),
  cancelado_en          timestamptz,
  motivo_cancelacion    text,
  creado_en             timestamptz not null default now(),
  actualizado_en        timestamptz not null default now(),
  unique (empresa_seguridad_id, sitio_id)
);
comment on table empresa_sitios is 'Asignación de una empresa externa a un sitio. exclusivo = solo esa empresa cubre el sitio (excluye internos y otras empresas).';
create index if not exists idx_empresa_sitios_empresa on empresa_sitios(empresa_seguridad_id);
create index if not exists idx_empresa_sitios_sitio on empresa_sitios(sitio_id);
-- A lo más una empresa EXCLUSIVA por sitio.
create unique index if not exists ux_empresa_sitios_exclusivo
  on empresa_sitios(sitio_id) where exclusivo and estatus = 'activo';

drop trigger if exists trg_no_delete_empresa_sitios on empresa_sitios;
create trigger trg_no_delete_empresa_sitios before delete on empresa_sitios
  for each row execute function fn_bloquear_delete();
revoke delete on empresa_sitios from authenticated, anon;

drop trigger if exists trg_auditoria_empresa_sitios on empresa_sitios;
create trigger trg_auditoria_empresa_sitios after insert or update on empresa_sitios
  for each row execute function fn_bitacora_generica();

alter table empresa_sitios enable row level security;
drop policy if exists sel_empresa_sitios on empresa_sitios;
create policy sel_empresa_sitios on empresa_sitios for select to authenticated using (true);
drop policy if exists ins_empresa_sitios on empresa_sitios;
create policy ins_empresa_sitios on empresa_sitios for insert to authenticated
  with check (coalesce(fn_rol_actual(),'') in ('administrador','coordinador','operador'));
drop policy if exists upd_empresa_sitios on empresa_sitios;
create policy upd_empresa_sitios on empresa_sitios for update to authenticated
  using (coalesce(fn_rol_actual(),'') in ('administrador','coordinador','operador'))
  with check (coalesce(fn_rol_actual(),'') in ('administrador','coordinador','operador'));

-- 4) rpc_cancelar_registro += empresas_seguridad / empresa_sitios ------
create or replace function rpc_cancelar_registro(p_tabla text, p_id uuid, p_motivo text)
returns void as $$
begin
  if p_tabla not in ('personas','vehiculos','ubicaciones','vinculos','casos','personal',
                     'ordenes','evidencias','asuntos_internos','llamadas_cad','despachos',
                     'barandilla','equipo','incidentes','presuntos','kardex',
                     'patrullas','armamento','comunicacion','bodycams','otros',
                     'rol_servicio','rol_servicio_asignaciones','abordamientos','accidentes',
                     'tareas','tarea_asignaciones','transmisiones','caso_relaciones',
                     'guardia_capacitacion','clientes','sitios','turnos',
                     'puntos_control','rondines','camaras','accesos','credenciales',
                     'citas','transportistas','zonas','zona_permisos','sla_metas',
                     'contratos','contrato_servicios','contrato_puestos','contrato_requerimientos',
                     'empresas_seguridad','empresa_sitios') then
    raise exception 'Tabla no reconocida: %', p_tabla;
  end if;
  if p_tabla = 'asuntos_internos'
     and coalesce(fn_rol_actual(), '') not in ('asuntos_internos','administrador') then
    raise exception 'No autorizado para cancelar registros de asuntos internos.';
  end if;
  execute format(
    'update %I set estatus = ''cancelado'', cancelado_en = now(), motivo_cancelacion = $1, actualizado_en = now() where id = $2',
    p_tabla
  ) using p_motivo, p_id;
end;
$$ language plpgsql security definer;

-- 5) Elegibilidad de un guardia para un sitio --------------------------
-- Empresa exclusiva del sitio (si la hay).
create or replace function fn_sitio_empresa_exclusiva(p_sitio uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select empresa_seguridad_id from empresa_sitios
   where sitio_id = p_sitio and exclusivo and estatus = 'activo' limit 1;
$$;
grant execute on function fn_sitio_empresa_exclusiva(uuid) to authenticated;

-- ¿Puede p_personal cubrir p_sitio?
--   * Sitio exclusivo de una empresa => solo externos de ESA empresa.
--   * Sitio normal => internos SIEMPRE; externos solo si su empresa está asignada al sitio.
create or replace function fn_personal_elegible_sitio(p_personal uuid, p_sitio uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  v_tipo text; v_empresa uuid; v_excl uuid;
begin
  if p_sitio is null then return true; end if;
  select tipo_contratacion, empresa_seguridad_id into v_tipo, v_empresa
    from personal where id = p_personal;
  if v_tipo is null then return false; end if;

  v_excl := fn_sitio_empresa_exclusiva(p_sitio);
  if v_excl is not null then
    -- Sitio exclusivo: solo externos de esa empresa.
    return v_tipo = 'externo' and v_empresa = v_excl;
  end if;

  -- Sitio normal.
  if v_tipo = 'interno' then
    return true;
  end if;
  -- Externo: su empresa debe estar asignada al sitio.
  return exists (
    select 1 from empresa_sitios es
     where es.sitio_id = p_sitio and es.empresa_seguridad_id = v_empresa and es.estatus = 'activo'
  );
end $$;
grant execute on function fn_personal_elegible_sitio(uuid, uuid) to authenticated;

-- 6) Guardias disponibles para un turno, filtrados por SITIO -----------
-- Igual que rpc_guardias_disponibles (activo, no en el turno, anti-fatiga) pero
-- acotado al pool elegible del sitio. Si p_sitio es null, no filtra por sitio.
drop function if exists rpc_guardias_disponibles_sitio(uuid, uuid);
create or replace function rpc_guardias_disponibles_sitio(p_turno uuid, p_sitio uuid default null)
returns table(
  personal_id       uuid,
  nombre            text,
  categoria         text,
  rol               text,
  tipo_contratacion text,
  empresa_id        uuid,
  empresa           text,
  run               int
) language plpgsql stable security definer set search_path = public as $$
declare v_new tstzrange; v_max int;
begin
  select coalesce(turno_max_consecutivos, 2) into v_max from config_sistema where id = true;
  v_max := coalesce(v_max, 2);
  v_new := fn_turno_ventana(p_turno);

  return query
  select x.personal_id, x.nombre, x.categoria, x.rol, x.tipo_contratacion, x.empresa_id, x.empresa, x.run
  from (
    select p.id as personal_id,
      trim(coalesce(pe.nombre,'') || ' ' || coalesce(pe.apellido_paterno,'') || ' ' || coalesce(pe.apellido_materno,'')) as nombre,
      p.categoria,
      coalesce(up.rol, 'guardia') as rol,
      p.tipo_contratacion,
      p.empresa_seguridad_id as empresa_id,
      emp.razon_social as empresa,
      case when v_new is null then 1 else fn_turno_run(p.id, v_new) end as run
    from personal p
    left join personas pe on pe.id = p.persona_id
    left join usuarios_perfil up on up.id = p.usuario_id
    left join empresas_seguridad emp on emp.id = p.empresa_seguridad_id
    where p.estatus = 'activo' and p.estado_laboral = 'activo'
      and p.id not in (select tg.personal_id from turno_guardias tg where tg.turno_id = p_turno and tg.estatus = 'activo')
      and p.id not in (select ts.supervisor_personal_id from turno_supervisores ts where ts.turno_id = p_turno and ts.estatus = 'activo')
      and fn_personal_elegible_sitio(p.id, p_sitio)
  ) x
  where v_new is null or x.run <= v_max
  order by x.rol, x.nombre;
end $$;
grant execute on function rpc_guardias_disponibles_sitio(uuid, uuid) to authenticated;

-- rpc_guardias_disponibles(p_turno): compat — ahora también trae tipo/empresa.
drop function if exists rpc_guardias_disponibles(uuid);
create or replace function rpc_guardias_disponibles(p_turno uuid)
returns table(
  personal_id       uuid,
  nombre            text,
  categoria         text,
  rol               text,
  tipo_contratacion text,
  empresa_id        uuid,
  empresa           text,
  run               int
) language plpgsql stable security definer set search_path = public as $$
begin
  return query select * from rpc_guardias_disponibles_sitio(p_turno, null);
end $$;
grant execute on function rpc_guardias_disponibles(uuid) to authenticated;
