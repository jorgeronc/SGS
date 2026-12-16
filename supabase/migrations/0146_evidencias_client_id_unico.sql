-- 0146_evidencias_client_id_unico.sql
-- Seguro adicional contra evidencias duplicadas desde el móvil offline + limpieza
-- de los duplicados ya existentes (p. ej. el triplicado observado en pruebas).
--
-- La corrección de fondo del triplicado es el candado (mutex) en la cola del
-- móvil, que evita drenados en paralelo. Este índice único es defensa en
-- profundidad a nivel BD.
--
-- IMPORTANTE: puede haber duplicados donde algunas copias ya estén CANCELADAS
-- (p. ej. canceladas a mano en la web) pero conservando el client_id. El índice
-- mira TODAS las filas, así que la limpieza debe dejar el client_id en UNA sola
-- fila sin importar el estatus. Por eso son dos pasos:
--   1) cancelar los duplicados ACTIVOS sobrantes (conservar el más antiguo);
--   2) quitar el client_id a TODOS los duplicados sobrantes (activos o no),
--      dejándolo solo en la copia conservada, para que el índice pueda crearse.
-- Es idempotente: se puede re-ejecutar sin problema.

-- 1) Cancelar los duplicados ACTIVOS sobrantes (WORM: cancelar, no borrar).
with ranked as (
  select id,
         row_number() over (
           partition by datos_adicionales->>'client_id'
           order by creado_en, id
         ) as rn
  from evidencias
  where datos_adicionales->>'client_id' is not null
)
update evidencias e
set estatus = 'cancelado',
    cancelado_en = now(),
    motivo_cancelacion = coalesce(e.motivo_cancelacion, 'Duplicado por sincronización fuera de línea (limpieza 0146)'),
    actualizado_en = now()
from ranked r
where e.id = r.id and r.rn > 1 and e.estatus = 'activo';

-- 2) Quitar el client_id a TODOS los duplicados sobrantes (sin importar estatus),
--    dejándolo solo en la copia más antigua (la conservada).
with ranked as (
  select id,
         row_number() over (
           partition by datos_adicionales->>'client_id'
           order by creado_en, id
         ) as rn
  from evidencias
  where datos_adicionales->>'client_id' is not null
)
update evidencias e
set datos_adicionales = e.datos_adicionales - 'client_id',
    actualizado_en = now()
from ranked r
where e.id = r.id and r.rn > 1;

-- 3) Índice único parcial por client_id (ya solo una fila porta cada valor).
create unique index if not exists ux_evidencias_client_id
  on evidencias ((datos_adicionales->>'client_id'))
  where (datos_adicionales->>'client_id') is not null;
