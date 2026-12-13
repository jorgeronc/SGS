-- =====================================================================
-- 0140_sitios_directorio_estado_ciudad.sql · SGS
--
-- Relaciona el directorio de autoridades con los sitios por ESTADO y CIUDAD
-- (una ciudad/estado agrupa varios sitios). Una autoridad cubre un área
-- (estado y/o ciudad) o un sitio específico, o es general.
--
--   * sitios            += estado, ciudad
--   * directorio_autoridades += estado, ciudad  (cobertura; sitio_id ya existe 0139)
--   * Re-define el acotamiento por cliente del directorio para considerar el área:
--     un usuario acotado ve una autoridad si es general, si su sitio_id es de sus
--     sitios, o si su estado/ciudad coincide con los de alguno de sus sitios.
-- =====================================================================

alter table sitios add column if not exists estado text;
alter table sitios add column if not exists ciudad text;
comment on column sitios.estado is 'Estado/entidad del sitio (para agrupar y relacionar autoridades por área).';
comment on column sitios.ciudad is 'Ciudad/municipio del sitio.';

alter table directorio_autoridades add column if not exists estado text;
alter table directorio_autoridades add column if not exists ciudad text;
comment on column directorio_autoridades.estado is 'Estado que cubre la autoridad (null = cualquiera).';
comment on column directorio_autoridades.ciudad is 'Ciudad/municipio que cubre la autoridad (null = cualquiera).';
create index if not exists idx_directorio_estado on directorio_autoridades(estado);
create index if not exists idx_directorio_ciudad on directorio_autoridades(ciudad);

-- Acotamiento por cliente, ahora por área (estado/ciudad) además de sitio.
drop policy if exists scope_cli_directorio on directorio_autoridades;
create policy scope_cli_directorio on directorio_autoridades as restrictive for select to authenticated
  using (
    fn_cliente_actual() is null                                   -- admin / sin cliente: ve todo
    or (estado is null and ciudad is null and sitio_id is null)   -- autoridad general: visible para todos
    or (sitio_id is not null and sitio_id in (select fn_sitios_cliente_actual()))  -- específica de uno de sus sitios
    or (
         (estado is not null or ciudad is not null)               -- por área: coincide con alguno de sus sitios
         and exists (
           select 1 from sitios s
            where s.cliente_id = fn_cliente_actual()
              and (directorio_autoridades.estado is null or s.estado = directorio_autoridades.estado)
              and (directorio_autoridades.ciudad is null or s.ciudad = directorio_autoridades.ciudad)
         )
       )
  );
