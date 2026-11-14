# Pedidos Alma Dulce

Aplicación web de gestión de pedidos para **Alma Dulce**, un emprendimiento (ficticio) de repostería por encargo que hoy recibe sus pedidos por Instagram y WhatsApp. Centraliza el catálogo, los pedidos con sus estados, los abonos, el calendario de entregas y el reporte de ventas, con acceso por roles.

Proyecto del **Taller de Diseño y Desarrollo de Soluciones (TIHI42)** — INACAP · Evaluación Sumativa 3.
Autora: Francisca Muñoz.

| | |
|---|---|
| **URL pública** | `https://TU_DOMINIO` *(completar después del despliegue)* |
| **Arquitectura** | MVC — Vista (React) · Controlador (Express: rutas, middlewares, validadores, controladores) · Modelo (servicios + modelos) |
| **Stack** | Node.js 22 · Express 5 · PostgreSQL 16 · React 19 + Vite · Zod · bcrypt · JWT · Helmet · Jest + Supertest |
| **Nube (AWS)** | EC2 (Ubuntu + Nginx + systemd) · RDS for PostgreSQL · S3 privado para fotos · IAM con mínimo privilegio |

## Credenciales de prueba

| Rol | Correo | Clave |
|---|---|---|
| Administradora | `admin@almadulce.cl` | `AlmaDulce#Admin26` |
| Ayudante | `ayudante@almadulce.cl` | `AlmaDulce#Ayud26` |
| Cliente | `camila@correo.cl` (también `javiera@correo.cl`, `diego@correo.cl`) | `AlmaDulce#Cli26` |

Son datos ficticios cargados por `backend/src/db/04_datos_prueba.sql`.

## Funcionalidades por historia de usuario

| HU | Funcionalidad | Pantalla | Ruta de la API |
|---|---|---|---|
| HU01 | Iniciar sesión según rol | Iniciar sesión | `POST /api/auth/login` |
| HU02 | Crear, activar y desactivar usuarios | Usuarios | `GET/POST /api/usuarios`, `PATCH /api/usuarios/:id/(des)activar` |
| HU03 | Crear, editar y desactivar productos con foto (S3) | Productos | `POST/PUT /api/productos`, `POST /api/productos/foto/url-subida` |
| HU04 | Ver el catálogo (también sin sesión) | Catálogo | `GET /api/productos` |
| HU05 | La cliente crea su pedido y ve sus estados | Catálogo → Nuevo pedido → Mis pedidos | `POST/GET /api/pedidos` |
| HU06 | La ayudante registra pedidos de Instagram/WhatsApp | Nuevo pedido | `POST /api/pedidos` (con `cliente_id` y `canal`) |
| HU07 | Cambiar estado con historial | Detalle del pedido | `PATCH /api/pedidos/:id/estado` |
| HU08 | Registrar abonos y ver saldo | Detalle del pedido | `POST /api/pedidos/:id/pagos` |
| HU09 | Calendario semanal y mensual | Calendario | `GET /api/calendario?desde&hasta` |
| HU10 | Reporte de ventas por período | Ventas | `GET /api/reportes/ventas?desde&hasta` |

## Estructura de carpetas

```
almadulce-pedidos/
├── backend/
│   ├── src/
│   │   ├── config/        env.js (valida el .env) y db.js (conector único a PostgreSQL)
│   │   ├── models/        MODELO: User, Producto, Pedido (solo consultas con parámetros y procedimientos)
│   │   ├── services/      MODELO: reglas de negocio (Auth, Usuario, Producto, Pedido, Pago, Reporte, Storage)
│   │   ├── controllers/   CONTROLADOR: delgados, sin reglas de negocio
│   │   ├── routes/        CONTROLADOR: cada ruta declara rol permitido y esquema de validación
│   │   ├── middlewares/   CONTROLADOR: authenticate, requireRole, validate, errorHandler
│   │   ├── validators/    CONTROLADOR: esquemas Zod
│   │   ├── db/            Scripts SQL: 01 esquema, 02 procedimientos, 03 permisos, 04 datos de prueba
│   │   ├── app.js         arma Express (Helmet, API, interfaz compilada, errores)
│   │   └── server.js
│   ├── scripts/db-setup.js   crea la BD completa y el usuario almadulce_app
│   └── tests/                41 pruebas automatizadas (Jest + Supertest)
├── frontend/
│   └── src/
│       ├── views/         VISTA: pantallas (React)
│       ├── components/    VISTA: componentes reutilizables
│       ├── context/       estado de sesión, avisos y carrito
│       └── services/      api.js (única conexión con la API) y formato.js
├── deploy/                Nginx, systemd, política IAM, CORS de S3, scripts de instalación
├── docs/                  Guía de despliegue en AWS y guion del video
└── evidencias/            Capturas de interfaces y de AWS
```

## Base de datos

PostgreSQL normalizado en 3FN (`usuarios`, `productos`, `pedidos`, `detalle_pedido`, `historial_estados`, `pagos`). El total del pedido **no se guarda**: se calcula desde el detalle en la vista `v_pedidos_resumen`.

- **Procedimientos almacenados (escritura atómica):** `sp_crear_pedido`, `sp_cambiar_estado`, `sp_registrar_pago`.
- **Funciones de extracción:** `fn_catalogo`, `fn_pedidos_listar`, `fn_pedido_obtener`, `fn_pedido_detalle`, `fn_pedido_historial`, `fn_pedido_pagos`, `fn_calendario_entregas`, `fn_reporte_ventas`, `fn_productos_mas_vendidos`.
- **Mínimo privilegio:** la aplicación usa `almadulce_app` (SELECT, INSERT, UPDATE y EXECUTE; sin DELETE, DROP ni TRUNCATE).

## Ejecutar en local

Requisitos: Node.js 20 o superior y PostgreSQL 14 o superior.

```bash
# 1. Base de datos
createdb almadulce
cd backend
cp .env.example .env          # completar claves; generar JWT_SECRET como indica el archivo
npm install
npm run db:setup -- --seed     # tablas + procedimientos + usuario almadulce_app + datos de prueba

# 2. API (puerto 3000)
npm run dev

# 3. Interfaz (otra terminal, puerto 5173, usa la API por proxy)
cd ../frontend
npm install
npm run dev
```

Para servir todo desde Express (como en producción): `cd frontend && npm run build`, y luego `cd ../backend && npm start` → `http://localhost:3000`.

## Pruebas

```bash
createdb almadulce_test
cd backend
npm test            # 41 pruebas: unitarias, funcionales, de arquitectura (403), seguridad e integración con PostgreSQL
npm run audit       # CP22: npm audit de dependencias de producción
```

Las pruebas siguen los casos del plan de pruebas (CP01–CP28) y usan una base separada que se recrea en cada ejecución.

## Seguridad aplicada (resumen)

| Requisito | Implementación |
|---|---|
| RNF-SEC-01 secretos | `.env` fuera del repo; `config/env.js` valida y no arranca si falta algo; en AWS, S3 se usa con rol IAM (sin claves) |
| SEC-01 inyección SQL | Solo consultas con parámetros (`$1`) y llamadas a procedimientos |
| SEC-02 contraseñas | bcrypt con factor 12; nunca se devuelve el hash |
| SEC-03 control de acceso | `authenticate` + `requireRole` en cada ruta; el cliente solo ve sus pedidos |
| SEC-04 entradas | Esquemas Zod en el servidor + `CHECK` en la base de datos |
| SEC-05 errores | Mensajes genéricos; detalle técnico solo en el log del servidor |
| SEC-06 privilegios BD | Usuario `almadulce_app` sin DELETE/DROP |
| SEC-07 dependencias | Versiones exactas en `package.json` y `npm audit` |
| SEC-08 HTTPS | Nginx + Let's Encrypt; conexión a RDS con TLS verificando el certificado |
| SEC-09 sesión | JWT HS256 de 8 horas; mismo mensaje para correo o clave incorrectos; límite de 10 intentos fallidos cada 15 minutos |
| Extra | Helmet (CSP, nosniff, frame-ancestors), fotos solo JPG/PNG/WebP de hasta 2 MB validadas por S3 |

## Despliegue

Paso a paso en [`docs/GUIA_DESPLIEGUE_AWS.md`](docs/GUIA_DESPLIEGUE_AWS.md).
