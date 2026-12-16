-- 0146_evidencias_client_id_unico.sql
-- Seguro adicional contra evidencias duplicadas desde el móvil offline + limpieza
-- de los duplicados ya existentes (p. ej. el triplicado observado en pruebas).
--
-- La corrección de fondo del triplicado es el candado (mutex) en la cola del
-- móvil, que evita drenados en paralelo. Este índice único es defensa en
-- profundidad a nivel BD: si dos inserciones con el mismo client_id compitieran,
-- la segunda falla (23505) y el móvil reusa la existente en vez de duplicar
-- (igual que los rondines con ux_rondines_client_id).
--
-- Como ya pueden existir filas duplicadas con el mismo client_id, primero se
-- cancelan las sobrantes (se conserva la más antigua) y se les quita el client_id
-- para que no choquen con el índice; así la migración corre de una sola vez.

-- 1) Cancelar duplicados ACTIVOS que comparten client_id, conservando el más
--    antiguo (WORM: se cancelan, no se borran).
with ranked as (
  select id,
         row_number() over (
           partition by datos_adicionales->>'client_id'
           order by creado_en, id
         ) as rn
  from evidencias
  where datos_adicionales->>'client_id' is not null
    and estatus = 'activo'
)
update evidencias e
set estatus = 'cancelado',
    cancelado_en = now(),
    motivo_cancelacion = coalesce(e.motivo_cancelacion, 'Duplicado por sincronización fuera de línea (limpieza 0146)'),
    datos_adicionales = e.datos_adicionales - 'client_id',  -- solo la conservada porta el client_id
    actualizado_en = now()
from ranked r
where e.id = r.id and r.rn > 1;

-- 2) Índice único parcial por client_id (ya solo una fila porta cada valor).
create unique index if not exists ux_evidencias_client_id
  on evidencias ((datos_adicionales->>'client_id'))
  where (datos_adicionales->>'client_id') is not null;
