-- 0141: Empresas de seguridad (externas) — permisos de operación y licencia.
-- Campos OPCIONALES para registrar los documentos regulatorios de la empresa:
--  - Permiso de operación ESTATAL (número + vigencia)
--  - Permiso de operación FEDERAL (número + vigencia)
--  - Licencia Particular Colectiva (número + vigencia)
-- Ver mig. 0137 (creación de empresas_seguridad).

alter table empresas_seguridad
  add column if not exists permiso_estatal            text,
  add column if not exists permiso_estatal_vigencia   date,
  add column if not exists permiso_federal            text,
  add column if not exists permiso_federal_vigencia   date,
  add column if not exists licencia_colectiva          text,
  add column if not exists licencia_colectiva_vigencia date;

comment on column empresas_seguridad.permiso_estatal            is 'Nº de permiso de operación estatal (opcional).';
comment on column empresas_seguridad.permiso_estatal_vigencia   is 'Vigencia del permiso estatal (opcional).';
comment on column empresas_seguridad.permiso_federal            is 'Nº de permiso de operación federal (opcional).';
comment on column empresas_seguridad.permiso_federal_vigencia   is 'Vigencia del permiso federal (opcional).';
comment on column empresas_seguridad.licencia_colectiva          is 'Nº de Licencia Particular Colectiva (opcional).';
comment on column empresas_seguridad.licencia_colectiva_vigencia is 'Vigencia de la Licencia Particular Colectiva (opcional).';
