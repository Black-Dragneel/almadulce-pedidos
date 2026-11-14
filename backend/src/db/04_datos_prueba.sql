-- =====================================================================
-- Pedidos Alma Dulce - 04_datos_prueba.sql (script de carga)
-- Datos de prueba ficticios para demostrar el sistema.
-- Las fechas de los pedidos se calculan desde la fecha actual, para que el
-- calendario y el reporte siempre muestren datos al hacer la demostración.
--
-- Credenciales de prueba (cambiarlas si el sistema se usa de verdad):
--   administradora: admin@almadulce.cl     / AlmaDulce#Admin26
--   ayudante:       ayudante@almadulce.cl  / AlmaDulce#Ayud26
--   clientes:       camila@correo.cl, javiera@correo.cl, diego@correo.cl / AlmaDulce#Cli26
-- Las contraseñas se guardan con hash bcrypt (factor 12), nunca en texto plano.
-- =====================================================================

INSERT INTO usuarios (nombre, correo, telefono, clave_hash, rol) VALUES
 ('Valentina Rojas',  'admin@almadulce.cl',    '+56911111111', '$2b$12$IUqfLOO9OL5Hlx/DXUQOTeoLbMEqGnkBUW0ujldSZ8uqsryQCF.o6', 'administradora'),
 ('Paula Soto',       'ayudante@almadulce.cl', '+56922222222', '$2b$12$Wv4QDQGTM3e9wad7IQElHeXhOADAFOCIhWJLyacm.TYZL9OOliPAG', 'ayudante'),
 ('Camila Fuentes',   'camila@correo.cl',      '+56933333333', '$2b$12$/PVS/2ciNig7YA9Pty2Uz.9GwwgHZr05Cqo7tg6JBTXf/1aAAju4m', 'cliente'),
 ('Javiera Morales',  'javiera@correo.cl',     '+56944444444', '$2b$12$/PVS/2ciNig7YA9Pty2Uz.9GwwgHZr05Cqo7tg6JBTXf/1aAAju4m', 'cliente'),
 ('Diego Paredes',    'diego@correo.cl',       '+56955555555', '$2b$12$/PVS/2ciNig7YA9Pty2Uz.9GwwgHZr05Cqo7tg6JBTXf/1aAAju4m', 'cliente')
ON CONFLICT (correo) DO NOTHING;

INSERT INTO productos (nombre, descripcion, precio) VALUES
 ('Torta tres leches',        'Bizcocho húmedo con merengue. 15 porciones.',           28000),
 ('Torta de chocolate',       'Bizcocho de cacao con ganache. 15 porciones.',          30000),
 ('Cheesecake de frambuesa',  'Base de galleta y salsa de frambuesa. 12 porciones.',   26000),
 ('Kuchen de nuez',           'Masa de mantequilla con relleno de nuez. 10 porciones.',18000),
 ('Alfajores (docena)',       'Rellenos con manjar y bañados en chocolate.',            9000),
 ('Cupcakes (6 unidades)',    'Sabores surtidos con frosting de colores.',              8500),
 ('Galletas decoradas (12)',  'Galletas de mantequilla con glasé, diseño a pedido.',   12000),
 ('Pie de limón',             'Masa quebrada, crema de limón y merengue.',             16000)
ON CONFLICT (nombre) DO NOTHING;

-- Pedidos de ejemplo usando los mismos procedimientos almacenados de la aplicación.
DO $$
DECLARE
    v_admin    INTEGER := (SELECT id FROM usuarios WHERE correo = 'admin@almadulce.cl');
    v_ayud     INTEGER := (SELECT id FROM usuarios WHERE correo = 'ayudante@almadulce.cl');
    v_camila   INTEGER := (SELECT id FROM usuarios WHERE correo = 'camila@correo.cl');
    v_javiera  INTEGER := (SELECT id FROM usuarios WHERE correo = 'javiera@correo.cl');
    v_diego    INTEGER := (SELECT id FROM usuarios WHERE correo = 'diego@correo.cl');
    v_id       INTEGER;
    v_items    JSONB;
    v_saldo    INTEGER;
    v_p0 INTEGER := (SELECT id FROM productos WHERE nombre = 'Torta tres leches');
    v_p1 INTEGER := (SELECT id FROM productos WHERE nombre = 'Cupcakes (6 unidades)');
    v_p2 INTEGER := (SELECT id FROM productos WHERE nombre = 'Alfajores (docena)');
    v_p3 INTEGER := (SELECT id FROM productos WHERE nombre = 'Torta de chocolate');
    v_p4 INTEGER := (SELECT id FROM productos WHERE nombre = 'Cheesecake de frambuesa');
    v_p5 INTEGER := (SELECT id FROM productos WHERE nombre = 'Galletas decoradas (12)');
    v_p6 INTEGER := (SELECT id FROM productos WHERE nombre = 'Kuchen de nuez');
    v_p7 INTEGER := (SELECT id FROM productos WHERE nombre = 'Pie de limón');
BEGIN
    IF EXISTS (SELECT 1 FROM pedidos) THEN
        RETURN;  -- la carga ya se hizo
    END IF;

    -- Pedido entregado y pagado (semana pasada)
    v_items := jsonb_build_array(jsonb_build_object('producto_id', v_p0, 'cantidad', 1),
                           jsonb_build_object('producto_id', v_p1, 'cantidad', 2));
    CALL sp_crear_pedido(v_camila, v_camila, CURRENT_DATE - 6, 'web', 'Cumpleaños, escribir "Feliz día Sofi"', v_items, v_id);
    CALL sp_cambiar_estado(v_id, 'pendiente', 'en_preparacion', v_ayud);
    CALL sp_cambiar_estado(v_id, 'en_preparacion', 'entregado', v_ayud);
    CALL sp_registrar_pago(v_id, 22500, CURRENT_DATE - 10, 'transferencia', v_ayud, v_saldo);
    CALL sp_registrar_pago(v_id, 22500, CURRENT_DATE - 6, 'efectivo', v_ayud, v_saldo);

    -- Pedido recibido por Instagram, entregado, con saldo pendiente
    v_items := jsonb_build_array(jsonb_build_object('producto_id', v_p2, 'cantidad', 3));
    CALL sp_crear_pedido(v_javiera, v_ayud, CURRENT_DATE - 3, 'instagram', NULL, v_items, v_id);
    CALL sp_cambiar_estado(v_id, 'pendiente', 'en_preparacion', v_admin);
    CALL sp_cambiar_estado(v_id, 'en_preparacion', 'entregado', v_admin);
    CALL sp_registrar_pago(v_id, 15000, CURRENT_DATE - 5, 'transferencia', v_admin, v_saldo);

    -- Pedido cancelado (no debe sumar en el reporte)
    v_items := jsonb_build_array(jsonb_build_object('producto_id', v_p3, 'cantidad', 1));
    CALL sp_crear_pedido(v_diego, v_ayud, CURRENT_DATE - 2, 'whatsapp', 'Canceló por viaje', v_items, v_id);
    CALL sp_cambiar_estado(v_id, 'pendiente', 'cancelado', v_admin);

    -- Pedidos próximos
    v_items := jsonb_build_array(jsonb_build_object('producto_id', v_p4, 'cantidad', 1),
                           jsonb_build_object('producto_id', v_p5, 'cantidad', 1));
    CALL sp_crear_pedido(v_diego, v_ayud, CURRENT_DATE + 1, 'whatsapp', 'Retira en la tarde', v_items, v_id);
    CALL sp_cambiar_estado(v_id, 'pendiente', 'en_preparacion', v_ayud);
    CALL sp_registrar_pago(v_id, 19000, CURRENT_DATE - 1, 'transferencia', v_ayud, v_saldo);

    v_items := jsonb_build_array(jsonb_build_object('producto_id', v_p6, 'cantidad', 1),
                           jsonb_build_object('producto_id', v_p2, 'cantidad', 1));
    CALL sp_crear_pedido(v_camila, v_camila, CURRENT_DATE + 3, 'web', NULL, v_items, v_id);

    v_items := jsonb_build_array(jsonb_build_object('producto_id', v_p3, 'cantidad', 1));
    CALL sp_crear_pedido(v_javiera, v_ayud, CURRENT_DATE + 5, 'instagram', 'Decoración en tonos pastel', v_items, v_id);
    CALL sp_registrar_pago(v_id, 15000, CURRENT_DATE, 'transferencia', v_ayud, v_saldo);

    v_items := jsonb_build_array(jsonb_build_object('producto_id', v_p7, 'cantidad', 2));
    CALL sp_crear_pedido(v_diego, v_admin, CURRENT_DATE + 8, 'otro', 'Pedido por teléfono', v_items, v_id);
END;
$$;
