-- 0134 · CAD: ver incidentes cerrados/cancelados + acotar por cliente
--
-- Problema: la política sel_llamadas_cad (0011) solo dejaba ver los incidentes
-- NO activos (cerrado/cancelado) a los roles supervisor/investigador/administrador
-- (herencia de SCP policial). Un operador de consola C5 veía el incidente mientras
-- estaba abierto, pero al CERRARLO desaparecía de su lista (al admin sí le aparecía).
--
-- Arreglo:
--   1) Quita el candado por rol: cualquier usuario autenticado puede LEER CAD (el
--      acceso al módulo ya se controla por el RBAC de menú, migraciones 0131/0132).
--   2) Acota por cliente (igual que 0133) vía el sitio del incidente (llamadas_cad
--      tiene sitio_id, 0062). Un usuario con cliente asignado solo ve los incidentes
--      de SUS instalaciones (de cualquier estatus); admin / sin cliente ven todo.
--      Esto es imprescindible: sin el punto 2, quitar el candado del punto 1 dejaría
--      ver al usuario C5 los CAD cerrados de TODOS los clientes (fuga).
--
-- Nota: un incidente SIN sitio (sitio_id NULL) no lo ve el usuario acotado (no es de
-- sus instalaciones). En un C5, los incidentes de sus instalaciones llevan sitio.

-- 1) Lectura permisiva (sin candado por rol). Mantiene insert/update como estaban.
drop policy if exists sel_llamadas_cad on llamadas_cad;
create policy sel_llamadas_cad on llamadas_cad for select to authenticated using (true);

-- 2) Acotamiento por cliente (restrictiva), vía el sitio del incidente.
--    Usa los helpers de 0133 (fn_cliente_actual / fn_sitios_cliente_actual).
drop policy if exists scope_cli_llamadas_cad on llamadas_cad;
create policy scope_cli_llamadas_cad on llamadas_cad as restrictive for select to authenticated
  using ( fn_cliente_actual() is null or sitio_id in (select fn_sitios_cliente_actual()) );
