-- 0143: Permitir cancelar (WORM) registros de directorio_autoridades.
--
-- El RPC rpc_cancelar_registro valida p_tabla contra una lista blanca; la tabla
-- directorio_autoridades no estaba incluida, por eso al cancelar una autoridad
-- salía "Tabla no reconocida: directorio_autoridades" y no se cancelaba. No es
-- por asociaciones (vínculos a incidentes, etc.): es solo la lista blanca.
-- Se re-crea la función idéntica a la mig. 0137 agregando 'directorio_autoridades'.
-- La tabla ya tiene estatus/cancelado_en/motivo_cancelacion/actualizado_en (mig. 0068).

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
                     'empresas_seguridad','empresa_sitios','directorio_autoridades') then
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
