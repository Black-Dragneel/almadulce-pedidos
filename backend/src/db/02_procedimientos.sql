-- =====================================================================
-- Pedidos Alma Dulce - 02_procedimientos.sql
-- Procedimientos almacenados (escritura) y funciones (extracción de datos).
--
-- * Las ESCRITURAS que tocan varias tablas son PROCEDURE: se ejecutan con CALL
--   y guardan todo o nada (pedido + detalle + historial, por ejemplo).
-- * Las EXTRACCIONES para mostrar datos (catálogo, pedidos, calendario, reporte)
--   son FUNCTION que devuelven tablas, porque en PostgreSQL un procedimiento
--   no puede devolver un conjunto de filas.
--
-- Las reglas de negocio se validan primero en los servicios (Modelo del MVC).
-- Estos procedimientos repiten las validaciones críticas como última barrera
-- y responden con códigos propios:
--   AD400 = dato inválido · AD404 = no existe · AD409 = conflicto de estado
-- =====================================================================

-- ---------------------------------------------------------------------
-- ESCRITURA 1: crear un pedido con su detalle y su primer registro de historial.
-- p_items es un JSON: [{"producto_id": 1, "cantidad": 2}, ...]
-- Los precios se toman SIEMPRE de la tabla productos, nunca del cliente.
-- ---------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_crear_pedido(
    p_cliente_id     INTEGER,
    p_creado_por     INTEGER,
    p_fecha_entrega  DATE,
    p_canal          VARCHAR,
    p_notas          VARCHAR,
    p_items          JSONB,
    INOUT p_pedido_id INTEGER DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_items_pedidos  INTEGER;
    v_items_validos  INTEGER;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM usuarios WHERE id = p_cliente_id AND rol = 'cliente' AND activo) THEN
        RAISE EXCEPTION 'El cliente no existe o no está activo' USING ERRCODE = 'AD400';
    END IF;

    v_items_pedidos := jsonb_array_length(p_items);
    IF v_items_pedidos < 1 OR v_items_pedidos > 50 THEN
        RAISE EXCEPTION 'El pedido debe tener entre 1 y 50 productos' USING ERRCODE = 'AD400';
    END IF;

    SELECT count(*) INTO v_items_validos
    FROM jsonb_to_recordset(p_items) AS i(producto_id INTEGER, cantidad INTEGER)
    JOIN productos pr ON pr.id = i.producto_id AND pr.activo;

    IF v_items_validos <> v_items_pedidos THEN
        RAISE EXCEPTION 'Uno o más productos no existen o no están disponibles' USING ERRCODE = 'AD400';
    END IF;

    INSERT INTO pedidos (cliente_id, fecha_entrega, canal, notas, creado_por)
    VALUES (p_cliente_id, p_fecha_entrega, p_canal, p_notas, p_creado_por)
    RETURNING id INTO p_pedido_id;

    INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario)
    SELECT p_pedido_id, pr.id, i.cantidad, pr.precio
    FROM jsonb_to_recordset(p_items) AS i(producto_id INTEGER, cantidad INTEGER)
    JOIN productos pr ON pr.id = i.producto_id;

    INSERT INTO historial_estados (pedido_id, estado_anterior, estado_nuevo, usuario_id)
    VALUES (p_pedido_id, NULL, 'pendiente', p_creado_por);
END;
$$;

-- ---------------------------------------------------------------------
-- ESCRITURA 2: cambiar el estado de un pedido y registrar quién y cuándo.
-- p_estado_esperado evita pisar un cambio hecho al mismo tiempo por otra persona.
-- ---------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_cambiar_estado(
    p_pedido_id        INTEGER,
    p_estado_esperado  VARCHAR,
    p_estado_nuevo     VARCHAR,
    p_usuario_id       INTEGER
)
LANGUAGE plpgsql
AS $$
BEGIN
    UPDATE pedidos
       SET estado = p_estado_nuevo
     WHERE id = p_pedido_id
       AND estado = p_estado_esperado
       AND estado NOT IN ('entregado', 'cancelado');

    IF NOT FOUND THEN
        RAISE EXCEPTION 'El pedido cambió de estado o ya está cerrado' USING ERRCODE = 'AD409';
    END IF;

    INSERT INTO historial_estados (pedido_id, estado_anterior, estado_nuevo, usuario_id)
    VALUES (p_pedido_id, p_estado_esperado, p_estado_nuevo, p_usuario_id);
END;
$$;

-- ---------------------------------------------------------------------
-- ESCRITURA 3: registrar un abono. Bloquea el pedido mientras calcula el saldo
-- para que dos abonos simultáneos no superen el total.
-- ---------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_registrar_pago(
    p_pedido_id   INTEGER,
    p_monto       INTEGER,
    p_fecha       DATE,
    p_medio       VARCHAR,
    p_usuario_id  INTEGER,
    INOUT p_saldo INTEGER DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_estado  VARCHAR;
BEGIN
    SELECT estado INTO v_estado FROM pedidos WHERE id = p_pedido_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'El pedido no existe' USING ERRCODE = 'AD404';
    END IF;
    IF v_estado = 'cancelado' THEN
        RAISE EXCEPTION 'No se pueden registrar pagos en un pedido cancelado' USING ERRCODE = 'AD409';
    END IF;

    SELECT saldo INTO p_saldo FROM v_pedidos_resumen WHERE id = p_pedido_id;
    IF p_monto > p_saldo THEN
        RAISE EXCEPTION 'El abono supera el saldo pendiente' USING ERRCODE = 'AD409';
    END IF;

    INSERT INTO pagos (pedido_id, monto, fecha, medio, registrado_por)
    VALUES (p_pedido_id, p_monto, p_fecha, p_medio, p_usuario_id);

    p_saldo := p_saldo - p_monto;
END;
$$;

-- ---------------------------------------------------------------------
-- EXTRACCIÓN 1: catálogo de productos (solo activos, salvo que se pidan todos).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_catalogo(p_incluir_inactivos BOOLEAN DEFAULT FALSE)
RETURNS TABLE (id INTEGER, nombre VARCHAR, descripcion VARCHAR, precio INTEGER,
               foto_key VARCHAR, activo BOOLEAN)
LANGUAGE sql STABLE
AS $$
    SELECT id, nombre, descripcion, precio, foto_key, activo
    FROM productos
    WHERE activo OR p_incluir_inactivos
    ORDER BY activo DESC, nombre;
$$;

-- ---------------------------------------------------------------------
-- EXTRACCIÓN 2: listado de pedidos con totales y saldo.
-- p_cliente_id NULL = todos (ayudante y administradora); con valor = solo los de ese cliente.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_pedidos_listar(
    p_cliente_id INTEGER DEFAULT NULL,
    p_estado     VARCHAR DEFAULT NULL,
    p_desde      DATE    DEFAULT NULL,
    p_hasta      DATE    DEFAULT NULL
)
RETURNS TABLE (id INTEGER, cliente_id INTEGER, cliente_nombre VARCHAR, fecha_entrega DATE,
               estado VARCHAR, canal VARCHAR, notas VARCHAR, total INTEGER, pagado INTEGER,
               saldo INTEGER, pagado_completo BOOLEAN, creado_en TIMESTAMPTZ)
LANGUAGE sql STABLE
AS $$
    SELECT id, cliente_id, cliente_nombre, fecha_entrega, estado, canal, notas,
           total, pagado, saldo, pagado_completo, creado_en
    FROM v_pedidos_resumen
    WHERE (p_cliente_id IS NULL OR cliente_id = p_cliente_id)
      AND (p_estado     IS NULL OR estado = p_estado)
      AND (p_desde      IS NULL OR fecha_entrega >= p_desde)
      AND (p_hasta      IS NULL OR fecha_entrega <= p_hasta)
    ORDER BY fecha_entrega, id;
$$;

-- ---------------------------------------------------------------------
-- EXTRACCIÓN 3: encabezado de un pedido (incluye quién lo registró).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_pedido_obtener(p_pedido_id INTEGER)
RETURNS TABLE (id INTEGER, cliente_id INTEGER, cliente_nombre VARCHAR, fecha_entrega DATE,
               estado VARCHAR, canal VARCHAR, notas VARCHAR, total INTEGER, pagado INTEGER,
               saldo INTEGER, pagado_completo BOOLEAN, creado_en TIMESTAMPTZ,
               creado_por INTEGER, creado_por_nombre VARCHAR)
LANGUAGE sql STABLE
AS $$
    SELECT r.id, r.cliente_id, r.cliente_nombre, r.fecha_entrega, r.estado, r.canal, r.notas,
           r.total, r.pagado, r.saldo, r.pagado_completo, r.creado_en,
           r.creado_por, u.nombre
    FROM v_pedidos_resumen r
    JOIN usuarios u ON u.id = r.creado_por
    WHERE r.id = p_pedido_id;
$$;

-- ---------------------------------------------------------------------
-- EXTRACCIÓN 4: líneas de detalle de un pedido.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_pedido_detalle(p_pedido_id INTEGER)
RETURNS TABLE (producto_id INTEGER, producto VARCHAR, cantidad INTEGER,
               precio_unitario INTEGER, subtotal INTEGER)
LANGUAGE sql STABLE
AS $$
    SELECT d.producto_id, pr.nombre, d.cantidad, d.precio_unitario,
           d.cantidad * d.precio_unitario
    FROM detalle_pedido d
    JOIN productos pr ON pr.id = d.producto_id
    WHERE d.pedido_id = p_pedido_id
    ORDER BY pr.nombre;
$$;

-- ---------------------------------------------------------------------
-- EXTRACCIÓN 5: historial de estados de un pedido.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_pedido_historial(p_pedido_id INTEGER)
RETURNS TABLE (estado_anterior VARCHAR, estado_nuevo VARCHAR, usuario VARCHAR, fecha TIMESTAMPTZ)
LANGUAGE sql STABLE
AS $$
    SELECT h.estado_anterior, h.estado_nuevo, u.nombre, h.fecha
    FROM historial_estados h
    JOIN usuarios u ON u.id = h.usuario_id
    WHERE h.pedido_id = p_pedido_id
    ORDER BY h.fecha, h.id;
$$;

-- ---------------------------------------------------------------------
-- EXTRACCIÓN 6: abonos de un pedido.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_pedido_pagos(p_pedido_id INTEGER)
RETURNS TABLE (id INTEGER, monto INTEGER, fecha DATE, medio VARCHAR, registrado_por VARCHAR)
LANGUAGE sql STABLE
AS $$
    SELECT pg.id, pg.monto, pg.fecha, pg.medio, u.nombre
    FROM pagos pg
    JOIN usuarios u ON u.id = pg.registrado_por
    WHERE pg.pedido_id = p_pedido_id
    ORDER BY pg.fecha, pg.id;
$$;

-- ---------------------------------------------------------------------
-- EXTRACCIÓN 7: calendario de entregas entre dos fechas, sin cancelados (HU09).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_calendario_entregas(p_desde DATE, p_hasta DATE)
RETURNS TABLE (id INTEGER, fecha_entrega DATE, cliente_nombre VARCHAR, estado VARCHAR,
               total INTEGER, saldo INTEGER, productos TEXT)
LANGUAGE sql STABLE
AS $$
    SELECT r.id, r.fecha_entrega, r.cliente_nombre, r.estado, r.total, r.saldo,
           (SELECT string_agg(d.cantidad || ' x ' || pr.nombre, ', ' ORDER BY pr.nombre)
              FROM detalle_pedido d JOIN productos pr ON pr.id = d.producto_id
             WHERE d.pedido_id = r.id)
    FROM v_pedidos_resumen r
    WHERE r.fecha_entrega BETWEEN p_desde AND p_hasta
      AND r.estado <> 'cancelado'
    ORDER BY r.fecha_entrega, r.id;
$$;

-- ---------------------------------------------------------------------
-- EXTRACCIÓN 8: reporte de ventas por período, por fecha de entrega (HU10).
-- Los pedidos cancelados no se suman.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_reporte_ventas(p_desde DATE, p_hasta DATE)
RETURNS TABLE (total_vendido BIGINT, cantidad_pedidos BIGINT, ticket_promedio INTEGER,
               total_cobrado BIGINT, por_cobrar BIGINT)
LANGUAGE sql STABLE
AS $$
    SELECT COALESCE(SUM(total), 0),
           COUNT(*),
           COALESCE(ROUND(AVG(total)), 0)::INTEGER,
           COALESCE(SUM(pagado), 0),
           COALESCE(SUM(saldo), 0)
    FROM v_pedidos_resumen
    WHERE fecha_entrega BETWEEN p_desde AND p_hasta
      AND estado <> 'cancelado';
$$;

-- ---------------------------------------------------------------------
-- EXTRACCIÓN 9: productos más vendidos del período (HU10).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_productos_mas_vendidos(p_desde DATE, p_hasta DATE, p_limite INTEGER DEFAULT 5)
RETURNS TABLE (producto_id INTEGER, producto VARCHAR, unidades BIGINT, monto BIGINT)
LANGUAGE sql STABLE
AS $$
    SELECT pr.id, pr.nombre, SUM(d.cantidad), SUM(d.cantidad * d.precio_unitario)
    FROM detalle_pedido d
    JOIN pedidos p    ON p.id = d.pedido_id
    JOIN productos pr ON pr.id = d.producto_id
    WHERE p.fecha_entrega BETWEEN p_desde AND p_hasta
      AND p.estado <> 'cancelado'
    GROUP BY pr.id, pr.nombre
    ORDER BY SUM(d.cantidad) DESC, pr.nombre
    LIMIT p_limite;
$$;
