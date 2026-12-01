-- =====================================================================
-- Pedidos Alma Dulce - 01_esquema.sql
-- Crea las tablas normalizadas (3FN) del sistema.
-- Se ejecuta con el usuario administrador de la base (no con almadulce_app).
-- =====================================================================

-- Usuarios del sistema. El rol se restringe a los tres valores del diseño.
CREATE TABLE IF NOT EXISTS usuarios (
    id            SERIAL PRIMARY KEY,
    nombre        VARCHAR(80)  NOT NULL CHECK (length(trim(nombre)) >= 2),
    correo        VARCHAR(120) UNIQUE CHECK (correo = lower(correo)),  -- opcional: clientes de WhatsApp/Instagram pueden no tenerlo
    telefono      VARCHAR(20),
    clave_hash    CHAR(60)     NOT NULL,          -- hash bcrypt, nunca texto plano
    rol           VARCHAR(20)  NOT NULL CHECK (rol IN ('administradora', 'ayudante', 'cliente')),
    activo        BOOLEAN      NOT NULL DEFAULT TRUE,
    creado_en     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Para bases creadas con la versión anterior: el correo pasa a ser opcional.
ALTER TABLE usuarios ALTER COLUMN correo DROP NOT NULL;

-- Catálogo de productos. Aquí solo se guarda la clave de la foto (foto_key): en producción
-- la foto vive en Amazon S3 y en desarrollo local en la carpeta backend/uploads-dev.
CREATE TABLE IF NOT EXISTS productos (
    id              SERIAL PRIMARY KEY,
    nombre          VARCHAR(80)  NOT NULL UNIQUE CHECK (length(trim(nombre)) >= 2),
    descripcion     VARCHAR(300),
    precio          INTEGER      NOT NULL CHECK (precio > 0),   -- pesos chilenos, entero
    foto_key        VARCHAR(200) CHECK (foto_key ~ '^[A-Za-z0-9/._-]+$'),
    activo          BOOLEAN      NOT NULL DEFAULT TRUE,
    creado_en       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actualizado_en  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Encabezado del pedido. El total NO se guarda: se calcula desde el detalle
-- (guardarlo sería un dato derivado que rompe la 3FN y puede quedar desfasado).
CREATE TABLE IF NOT EXISTS pedidos (
    id             SERIAL PRIMARY KEY,
    cliente_id     INTEGER     NOT NULL REFERENCES usuarios(id),
    fecha_entrega  DATE        NOT NULL,
    estado         VARCHAR(20) NOT NULL DEFAULT 'pendiente'
                   CHECK (estado IN ('pendiente', 'en_preparacion', 'entregado', 'cancelado')),
    canal          VARCHAR(20) NOT NULL DEFAULT 'web'
                   CHECK (canal IN ('web', 'instagram', 'whatsapp', 'otro')),
    notas          VARCHAR(300),
    creado_por     INTEGER     NOT NULL REFERENCES usuarios(id),
    creado_en      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Detalle del pedido. precio_unitario es el precio vigente al momento del pedido:
-- no es redundante con productos.precio, porque el precio del catálogo puede cambiar.
CREATE TABLE IF NOT EXISTS detalle_pedido (
    pedido_id        INTEGER NOT NULL REFERENCES pedidos(id),
    producto_id      INTEGER NOT NULL REFERENCES productos(id),
    cantidad         INTEGER NOT NULL CHECK (cantidad BETWEEN 1 AND 100),
    precio_unitario  INTEGER NOT NULL CHECK (precio_unitario > 0),
    PRIMARY KEY (pedido_id, producto_id)
);

-- Trazabilidad: quién cambió el estado de un pedido y cuándo.
CREATE TABLE IF NOT EXISTS historial_estados (
    id               SERIAL PRIMARY KEY,
    pedido_id        INTEGER     NOT NULL REFERENCES pedidos(id),
    estado_anterior  VARCHAR(20),
    estado_nuevo     VARCHAR(20) NOT NULL,
    usuario_id       INTEGER     NOT NULL REFERENCES usuarios(id),
    fecha            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Abonos y pagos de cada pedido.
CREATE TABLE IF NOT EXISTS pagos (
    id              SERIAL PRIMARY KEY,
    pedido_id       INTEGER     NOT NULL REFERENCES pedidos(id),
    monto           INTEGER     NOT NULL CHECK (monto > 0),
    fecha           DATE        NOT NULL,
    medio           VARCHAR(20) NOT NULL DEFAULT 'transferencia'
                    CHECK (medio IN ('efectivo', 'transferencia', 'otro')),
    registrado_por  INTEGER     NOT NULL REFERENCES usuarios(id),
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Índices para las consultas frecuentes (calendario, pedidos de un cliente, reportes).
CREATE INDEX IF NOT EXISTS idx_pedidos_fecha_entrega ON pedidos (fecha_entrega);
CREATE INDEX IF NOT EXISTS idx_pedidos_cliente       ON pedidos (cliente_id);
CREATE INDEX IF NOT EXISTS idx_pagos_pedido          ON pagos (pedido_id);
CREATE INDEX IF NOT EXISTS idx_historial_pedido      ON historial_estados (pedido_id);

-- Vista de resumen: calcula total, pagado, saldo y si el pedido está pagado.
-- Fotos de productos guardadas en la base (solo con STORAGE_DRIVER=db, usado en la demo
-- publicada). En producción las fotos van a Amazon S3 y esta tabla queda vacía.
CREATE TABLE IF NOT EXISTS fotos (
    clave      VARCHAR(200) PRIMARY KEY CHECK (clave ~ '^productos/[a-f0-9-]+\.(jpg|png|webp)$'),
    tipo       VARCHAR(20)  NOT NULL CHECK (tipo IN ('image/jpeg', 'image/png', 'image/webp')),
    datos      BYTEA        NOT NULL CHECK (octet_length(datos) <= 2097152),
    creado_en  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE OR REPLACE VIEW v_pedidos_resumen AS
SELECT p.id,
       p.cliente_id,
       u.nombre                         AS cliente_nombre,
       p.fecha_entrega,
       p.estado,
       p.canal,
       p.notas,
       p.creado_por,
       p.creado_en,
       COALESCE(d.total, 0)             AS total,
       COALESCE(g.pagado, 0)            AS pagado,
       COALESCE(d.total, 0) - COALESCE(g.pagado, 0) AS saldo,
       (COALESCE(d.total, 0) > 0 AND COALESCE(g.pagado, 0) >= COALESCE(d.total, 0)) AS pagado_completo
FROM pedidos p
JOIN usuarios u ON u.id = p.cliente_id
LEFT JOIN (SELECT pedido_id, SUM(cantidad * precio_unitario)::INTEGER AS total
           FROM detalle_pedido GROUP BY pedido_id) d ON d.pedido_id = p.id
LEFT JOIN (SELECT pedido_id, SUM(monto)::INTEGER AS pagado
           FROM pagos GROUP BY pedido_id) g ON g.pedido_id = p.id;
