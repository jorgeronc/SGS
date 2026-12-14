-- 0142: Crear incidente desde una cámara llevando el SNAPSHOT como evidencia inicial.
--
-- Antes: rpc_camara_crear_incidente solo guardaba la URL EXTERNA del snapshot en
-- datos_adicionales (URL efímera, sin registro en Evidencias). Ahora el front:
--   1) llama a la edge function camara_vista (accion 'snapshot'), que descarga la
--      imagen del proveedor, la SUBE al bucket 'fotos' y crea la evidencia
--      (rpc_camara_snapshot_evidencia) -> devuelve { evidencia_id, folio, path };
--   2) llama a este RPC con p_evidencia_id + p_snapshot_path (ruta de Storage).
--
-- Este RPC entonces deja la evidencia ligada a AMBOS lados:
--   - en el INCIDENTE: la ruta entra a datos_adicionales.fotografias (se ve en las
--     pestañas Evidencias/Archivos del CAD) y se crea un vínculo cad->evidencia
--     (cuenta en el chip de Evidencias y aparece en Vínculos);
--   - en EVIDENCIAS: se marca el origen del registro (origen_tipo='cad',
--     origen_id, origen_folio) para que la columna "Origen" enlace al incidente.
-- Ver mig. 0067 (videovigilancia VMS).

drop function if exists rpc_camara_crear_incidente(uuid, text, text, text, text);

create or replace function rpc_camara_crear_incidente(
  p_camara uuid, p_tipo text default null, p_prioridad text default 'media',
  p_descripcion text default null, p_snapshot_url text default null,
  p_evidencia_id uuid default null, p_snapshot_path text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_cam camaras; v_id uuid; v_folio text;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select * into v_cam from camaras where id = p_camara;
  if v_cam.id is null then raise exception 'Cámara no encontrada'; end if;

  insert into llamadas_cad (tipo, prioridad, descripcion, sitio_id, direccion, latitud, longitud, datos_adicionales)
    values (p_tipo, coalesce(p_prioridad,'media'),
            coalesce(p_descripcion, 'Incidente detectado en cámara ' || coalesce(v_cam.nombre,'')),
            v_cam.sitio_id, coalesce(v_cam.ubicacion_desc, v_cam.nombre, 'Sitio'),
            v_cam.latitud, v_cam.longitud,
            jsonb_build_object('origen','videovigilancia','sourceType','CAMERA',
                               'camara_id', v_cam.id, 'camara_folio', v_cam.folio,
                               'zona', v_cam.zona, 'snapshot_url', p_snapshot_url,
                               -- La ruta persistida en Storage se muestra como foto del incidente.
                               'fotografias', case when p_snapshot_path is null
                                                   then '[]'::jsonb
                                                   else jsonb_build_array(p_snapshot_path) end))
    returning id, folio into v_id, v_folio;

  -- Vínculo cámara -> incidente (trazabilidad del origen).
  insert into vinculos (entidad_origen_tipo, entidad_origen_id, entidad_destino_tipo, entidad_destino_id, tipo_relacion)
    values ('camara', v_cam.id, 'incidente', v_id, 'incidente_desde_camara');

  -- Si venía una evidencia (snapshot ya persistido), ligarla al incidente y marcar su origen.
  if p_evidencia_id is not null then
    -- Aparece en la pestaña Evidencias del CAD y cuenta en su chip.
    insert into vinculos (entidad_origen_tipo, entidad_origen_id, entidad_destino_tipo, entidad_destino_id, tipo_relacion)
      values ('cad', v_id, 'evidencia', p_evidencia_id, 'evidencia_inicial');

    -- La columna "Origen" de Evidencias enlaza de vuelta al incidente.
    update evidencias
       set datos_adicionales = coalesce(datos_adicionales, '{}'::jsonb)
             || jsonb_build_object('origen_tipo','cad', 'origen_id', v_id, 'origen_folio', v_folio,
                                   'es_evidencia_inicial', true)
     where id = p_evidencia_id;
  end if;

  return jsonb_build_object('llamada_id', v_id, 'folio', v_folio);
end; $$;

grant execute on function rpc_camara_crear_incidente(uuid, text, text, text, text, uuid, text) to authenticated;
