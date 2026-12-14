-- 0144: Permitir cancelar (WORM) los registros de Seguridad Logística.
--
-- Mismas razones que la mig. 0143: faltaban en la lista blanca de
-- rpc_cancelar_registro, por lo que cancelar daba "Tabla no reconocida".
-- Se agregan: inspecciones, movimientos, transporte_activos, unidades_carga, sellos
-- (todas WORM-compatibles: estatus/cancelado_en/motivo_cancelacion/actualizado_en,
--  migs. 0074-0077). Se re-crea la función idéntica a la 0143 + estas tablas.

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
                     'empresas_seguridad','empresa_sitios','directorio_autoridades',
                     'inspecciones','movimientos','transporte_activos','unidades_carga','sellos') then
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
