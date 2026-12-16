-- 0145_rondin_offline.sql
-- Rondín fuera de línea (Fase 1): permite registrar el paso por un punto de
-- control SIN señal y sincronizarlo al reconectar, SIN mentir en la hora.
--
-- Problema que resuelve: hasta ahora rpc_rondin_marcar sellaba la hora del paso
-- con now() del servidor (rondines.fecha_hora default now()). Si el guardia pasa
-- a las 02:15 sin señal y sincroniza a las 02:35, el servidor registraba 02:35
-- -> dato de cumplimiento falso. Ahora el móvil envía la hora REAL de captura
-- (p_ts) y esa es la que queda como fecha_hora; creado_en sigue siendo la hora
-- de sincronización (auditoría transparente: "ocurrió" vs "se registró").
--
-- Idempotencia: el móvil manda p_client_id (UUID por captura). Un reintento con
-- el mismo client_id NO duplica el paso (lo detecta y devuelve el existente).
-- Un índice único parcial lo garantiza también ante condición de carrera.
--
-- Compatibilidad: la llamada en línea sigue funcionando (p_ts/p_client_id son
-- opcionales; sin p_ts la hora es now(), como antes).

-- Índice único parcial para deduplicar por client_id (solo filas con client_id).
create unique index if not exists ux_rondines_client_id
  on rondines ((datos_adicionales->>'client_id'))
  where (datos_adicionales->>'client_id') is not null;

-- Se elimina la firma anterior (7 args) antes de recrear con los nuevos
-- parámetros opcionales, para no dejar dos sobrecargas ambiguas en PostgREST.
drop function if exists rpc_rondin_marcar(text, uuid, uuid, double precision, double precision, text, text);

create or replace function rpc_rondin_marcar(
  p_codigo    text,
  p_personal  uuid default null,
  p_turno     uuid default null,
  p_lat       double precision default null,
  p_lng       double precision default null,
  p_novedad   text default null,
  p_metodo    text default 'qr',
  p_ts        timestamptz default null,   -- hora REAL de captura (offline); null = ahora
  p_client_id text default null,          -- id de cliente para deduplicar reintentos
  p_diferido  boolean default false       -- true si se sincroniza fuera de línea (tardío)
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_p       record;
  v_margen  integer;
  v_dist    double precision;
  v_dentro  boolean;
  v_evento  text;
  v_id      uuid;
  v_ses     uuid;
  v_esp     int;
  v_vis     int;
  v_fecha   timestamptz;
  v_cid     text := nullif(trim(coalesce(p_client_id, '')), '');
begin
  -- Idempotencia: si ya se registró este client_id, no se duplica el paso.
  if v_cid is not null then
    select id into v_id from rondines where datos_adicionales->>'client_id' = v_cid limit 1;
    if v_id is not null then
      return jsonb_build_object('id', v_id, 'duplicado', true, 'diferido', p_diferido);
    end if;
  end if;

  select id, nombre, sitio_id, latitud, longitud, coalesce(radio_m, 40) as radio_m, coalesce(tipo_punto,'control') as tipo_punto
    into v_p from puntos_control where codigo = p_codigo and estatus = 'activo' limit 1;
  if v_p.id is null then
    raise exception 'Código de punto de control no reconocido: %', p_codigo;
  end if;

  select coalesce(geofence_margen_m, 20) into v_margen from config_sistema where id = true;
  v_margen := coalesce(v_margen, 20);

  -- El GPS se capturó en el teléfono EN EL MOMENTO del escaneo, así que la
  -- validación de geocerca sigue siendo real aunque el paso suba más tarde.
  v_dist := fn_distancia_m(p_lat, p_lng, v_p.latitud, v_p.longitud);
  if v_dist is not null then v_dentro := v_dist <= (v_p.radio_m + v_margen); else v_dentro := null; end if;
  v_evento := v_p.tipo_punto;

  -- Hora oficial del paso = hora de captura (offline) o ahora (en línea).
  v_fecha := coalesce(p_ts, now());

  -- sesión abierta del guardia en el sitio del punto (si existe)
  if p_personal is not null then
    select id into v_ses from sesiones_rondin
      where personal_id = p_personal and sitio_id = v_p.sitio_id
        and estado = 'en_progreso' and estatus = 'activo' limit 1;
  end if;

  begin
    insert into rondines (punto_id, personal_id, turno_id, fecha_hora, latitud, longitud, novedad,
                          distancia_m, dentro_geocerca, tipo_evento, metodo, sesion_id, datos_adicionales)
      values (v_p.id, p_personal, p_turno, v_fecha, p_lat, p_lng, nullif(trim(coalesce(p_novedad,'')), ''),
              v_dist, v_dentro, v_evento, coalesce(nullif(p_metodo,''), 'qr'), v_ses,
              jsonb_strip_nulls(jsonb_build_object(
                'client_id', v_cid,
                'diferido', case when p_diferido then true else null end,
                'capturado_en', case when p_ts is not null
                                     then to_char(p_ts at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
                                     else null end
              )))
      returning id into v_id;
  exception when unique_violation then
    -- condición de carrera: otro envío insertó el mismo client_id primero
    select id into v_id from rondines where datos_adicionales->>'client_id' = v_cid limit 1;
    return jsonb_build_object('id', v_id, 'duplicado', true, 'diferido', p_diferido);
  end;

  -- actualiza avance de la sesión; si completó los obligatorios, la cierra
  if v_ses is not null then
    v_vis := fn_rondin_visitados(v_ses);
    select checkpoints_esperados into v_esp from sesiones_rondin where id = v_ses;
    update sesiones_rondin set checkpoints_visitados = v_vis, actualizado_en = now() where id = v_ses;
    if v_esp > 0 and v_vis >= v_esp then
      perform fn_rondin_cerrar_sesion(v_ses, 'checkpoints');
    end if;
  end if;

  return jsonb_build_object(
    'id', v_id, 'punto', v_p.nombre, 'evento', v_evento,
    'distancia_m', round(v_dist::numeric, 1), 'dentro', v_dentro,
    'radio_m', v_p.radio_m, 'margen_m', v_margen,
    'sesion_id', v_ses, 'diferido', p_diferido
  );
end;
$$;

grant execute on function rpc_rondin_marcar(text, uuid, uuid, double precision, double precision, text, text, timestamptz, text, boolean) to authenticated;
