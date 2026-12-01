-- =====================================================================
-- Pedidos Alma Dulce - 03_permisos.sql
-- Mínimo privilegio (SEC-06): la aplicación se conecta con almadulce_app,
-- que solo puede leer, insertar y actualizar. No puede borrar filas,
-- ni crear, modificar o eliminar tablas.
--
-- El usuario almadulce_app y su contraseña los crea el script
-- npm run db:setup (lee APP_DB_PASSWORD del .env), para que la clave
-- no quede escrita en este archivo.
-- =====================================================================

REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM almadulce_app;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM almadulce_app;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

GRANT USAGE ON SCHEMA public TO almadulce_app;

GRANT SELECT, INSERT, UPDATE ON usuarios, productos, pedidos, detalle_pedido,
                                historial_estados, pagos TO almadulce_app;
GRANT SELECT ON v_pedidos_resumen TO almadulce_app;
GRANT SELECT, INSERT ON fotos TO almadulce_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO almadulce_app;

GRANT EXECUTE ON PROCEDURE sp_crear_pedido(INTEGER, INTEGER, DATE, VARCHAR, VARCHAR, JSONB, INTEGER),
                           sp_cambiar_estado(INTEGER, VARCHAR, VARCHAR, INTEGER),
                           sp_registrar_pago(INTEGER, INTEGER, DATE, VARCHAR, INTEGER, INTEGER)
      TO almadulce_app;

GRANT EXECUTE ON FUNCTION fn_catalogo(BOOLEAN),
                          fn_pedidos_listar(INTEGER, VARCHAR, DATE, DATE),
                          fn_pedido_obtener(INTEGER),
                          fn_pedido_detalle(INTEGER),
                          fn_pedido_historial(INTEGER),
                          fn_pedido_pagos(INTEGER),
                          fn_calendario_entregas(DATE, DATE),
                          fn_reporte_ventas(DATE, DATE),
                          fn_productos_mas_vendidos(DATE, DATE, INTEGER)
      TO almadulce_app;
