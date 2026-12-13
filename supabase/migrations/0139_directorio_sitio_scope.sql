-- =====================================================================
-- 0139_directorio_sitio_scope.sql · SGS — Directorio de autoridades por sitio
--
-- El directorio de autoridades (servicios de emergencia contactables) ahora
-- puede ligarse a un SITIO. Regla pedida: un usuario acotado a su cliente (p. ej.
-- C5 o un cliente con varios sitios) NO debe ver las autoridades de sitios de
-- otros clientes. Las autoridades GENERALES (sin sitio) las ve todo el mundo.
--
-- Aditivo: columna nullable + una política RESTRICTIVE de SELECT (se combina AND
-- con la permisiva existente). Admin / usuarios sin cliente (fn_cliente_actual()
-- null) siguen viendo todo.
-- =====================================================================

alter table directorio_autoridades
  add column if not exists sitio_id uuid references sitios(id);
comment on column directorio_autoridades.sitio_id is
  'Sitio al que pertenece la autoridad (null = general, visible para todos). Base del acotamiento por cliente.';
create index if not exists idx_directorio_sitio on directorio_autoridades(sitio_id);

-- Acotamiento por cliente (vía el sitio de la autoridad). Reutiliza los helpers
-- de 0133 (fn_cliente_actual / fn_sitios_cliente_actual).
drop policy if exists scope_cli_directorio on directorio_autoridades;
create policy scope_cli_directorio on directorio_autoridades as restrictive for select to authenticated
  using (
    fn_cliente_actual() is null              -- admin / sin cliente: ve todo
    or sitio_id is null                      -- autoridad general: visible para todos
    or sitio_id in (select fn_sitios_cliente_actual())  -- autoridades de sus sitios
  );
