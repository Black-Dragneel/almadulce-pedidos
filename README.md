# Pedidos Alma Dulce

Aplicación web para gestionar los pedidos de **Alma Dulce**, un emprendimiento de repostería por encargo. Reemplaza el cuaderno y los mensajes sueltos de Instagram y WhatsApp por un registro único con catálogo, pedidos, abonos, calendario de entregas y reporte de ventas, con acceso según el rol de cada persona.

**Demo en línea:** https://almadulce-pedidos.onrender.com
*(Si nadie la ha usado en los últimos 15 minutos, tarda alrededor de un minuto en cargar la primera vez).*

## Qué resuelve

| Antes | Con Pedidos Alma Dulce |
|---|---|
| Los pedidos llegan por mensajes y se pierden | Todos quedan registrados, incluidos los de Instagram y WhatsApp |
| Las fechas de entrega se cruzan | Calendario semanal y mensual de entregas |
| No se sabe qué está pagado | Abonos por pedido con saldo pendiente |
| No hay registro de lo vendido | Reporte de ventas por período y productos más vendidos |
| La clienta tiene que preguntar cómo va su pedido | La clienta ve el estado de sus pedidos en línea |

## Roles

| Rol | Qué puede hacer |
|---|---|
| **Administradora** (dueña) | Todo: usuarios, productos con foto, pedidos, pagos, calendario y reporte de ventas |
| **Ayudante** | Registrar pedidos de Instagram y WhatsApp, crear clientes rápidos, cambiar estados y registrar abonos |
| **Cliente** | Crear su cuenta, ver el catálogo, hacer pedidos y seguir su estado |

El catálogo es público: se puede ver sin iniciar sesión.

### Cuentas de prueba (demo y entorno local)

| Rol | Correo | Clave |
|---|---|---|
| Administradora | `admin@almadulce.cl` | `AlmaDulce#Admin26` |
| Ayudante | `ayudante@almadulce.cl` | `AlmaDulce#Ayud26` |
| Cliente | `camila@correo.cl` | `AlmaDulce#Cli26` |

## Funcionalidades

| Historia | Funcionalidad | API |
|---|---|---|
| HU01 | Inicio de sesión según rol, con bloqueo tras 10 intentos fallidos | `POST /api/auth/login` |
| HU02 | Crear, activar y desactivar usuarios | `/api/usuarios` |
| HU03 | Crear, editar y desactivar productos con foto (JPG, PNG o WebP de hasta 2 MB) | `/api/productos` |
| HU04 | Catálogo público de productos activos | `GET /api/productos` |
| HU05 | La cliente crea su pedido y sigue su estado | `/api/pedidos` |
| HU06 | La ayudante registra pedidos de otros canales a nombre de un cliente | `POST /api/pedidos` |
| HU07 | Cambio de estado (Pendiente → En preparación → Entregado, o Cancelado) con historial | `PATCH /api/pedidos/:id/estado` |
| HU08 | Abonos con saldo pendiente; el pedido queda Pagado al completar el total | `POST /api/pedidos/:id/pagos` |
| HU09 | Calendario de entregas semanal y mensual | `GET /api/calendario` |
| HU10 | Reporte de ventas por período, sin pedidos cancelados | `GET /api/reportes/ventas` |

Además: registro público de clientes (siempre con rol cliente) y creación rápida de clientes por la ayudante, con nombre y teléfono, para quienes piden solo por WhatsApp.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Interfaz | React 19, React Router 7, Vite 8 |
| Servidor | Node.js 22, Express 5 |
| Base de datos | PostgreSQL 16 con procedimientos almacenados y funciones |
| Seguridad | bcrypt, JWT, Zod, Helmet, express-rate-limit |
| Fotos | Amazon S3 (producción), base de datos (demo) o carpeta local (desarrollo) |
| Pruebas | Jest y Supertest contra PostgreSQL real |

## Arquitectura

Patrón **MVC**:

- **Vista:** pantallas en React (`frontend/src/views`). No tiene reglas de negocio ni acceso a la base de datos; todo pasa por `services/api.js`.
- **Controlador:** rutas, middlewares, validadores y controladores de Express. Cada ruta declara qué roles pueden usarla y con qué esquema se validan sus datos.
- **Modelo:** servicios con las reglas de negocio y modelos que acceden a PostgreSQL solo con consultas parametrizadas y procedimientos almacenados.

```
almadulce-pedidos/
├── backend/
│   ├── src/
│   │   ├── config/        variables de entorno validadas y conexión a PostgreSQL
│   │   ├── models/        acceso a datos: User, Producto, Pedido
│   │   ├── services/      reglas de negocio: Auth, Usuario, Producto, Pedido, Pago, Reporte, Storage
│   │   ├── controllers/   reciben la petición, llaman al servicio y responden
│   │   ├── routes/        rutas con rol permitido y validación
│   │   ├── middlewares/   autenticación, roles, validación y manejo de errores
│   │   ├── validators/    esquemas Zod
│   │   ├── utils/         errores controlados y fechas en hora de Chile
│   │   └── db/            scripts SQL
│   ├── scripts/           db-setup.js (prepara la base) y crear-admin.js
│   └── tests/             45 pruebas automatizadas
├── frontend/
│   └── src/
│       ├── views/         pantallas
│       ├── components/    componentes reutilizables
│       ├── context/       sesión, carrito y avisos
│       └── services/      conexión con la API y formatos
├── deploy/                configuración del servidor en AWS
└── render.yaml            configuración de la demo en Render
```

## Base de datos

PostgreSQL normalizado en 3FN: `usuarios`, `productos`, `pedidos`, `detalle_pedido`, `historial_estados` y `pagos` (más `fotos`, usada solo en la demo). El total de cada pedido no se guarda en una columna: lo calcula la vista `v_pedidos_resumen` a partir del detalle, para que nunca quede desactualizado.

- **Escrituras** con procedimientos almacenados que hacen todo o nada: `sp_crear_pedido`, `sp_cambiar_estado` y `sp_registrar_pago`. Este último bloquea el pedido (`FOR UPDATE`) para que dos abonos simultáneos no superen el saldo.
- **Lecturas** con funciones: `fn_catalogo`, `fn_pedidos_listar`, `fn_pedido_obtener`, `fn_pedido_detalle`, `fn_pedido_historial`, `fn_pedido_pagos`, `fn_calendario_entregas`, `fn_reporte_ventas` y `fn_productos_mas_vendidos`.
- **Mínimo privilegio:** la aplicación se conecta con el usuario `almadulce_app`, que solo puede leer, insertar, actualizar y ejecutar los procedimientos. No puede borrar filas ni eliminar tablas.

Scripts en `backend/src/db`: `01_esquema.sql`, `02_procedimientos.sql`, `03_permisos.sql` y `04_datos_prueba.sql`.

## Instalación local

Requisitos: Node.js 20 o superior y PostgreSQL 14 o superior.

```bash
# 1. Crear la base de datos vacía
createdb -U postgres almadulce

# 2. Configurar el entorno
cd backend
cp .env.example .env     # completar las claves (ver comentarios del archivo)

# 3. Instalar y preparar la base (tablas, procedimientos, permisos y datos de prueba)
npm install
npm run db:setup -- --seed

# 4. Compilar la interfaz e iniciar
cd ../frontend && npm install && npm run build
cd ../backend && npm start      # abre http://localhost:3000
```

Para desarrollo con recarga automática: `npm run dev` en `backend` y en `frontend` (puerto 5173).

### Usarlo en el emprendimiento (sin datos de prueba)

```bash
cd backend
npm run db:setup        # base vacía
npm run crear-admin     # crea la cuenta de la dueña (pide nombre, correo, teléfono y clave)
npm start
```

Luego, como administradora, se crea a la ayudante en **Usuarios** y los productos con sus fotos en **Productos**.

## Pruebas

```bash
cd backend
npm test                # 45 pruebas: unitarias, funcionales, de integración y de seguridad
npm run audit           # vulnerabilidades en dependencias de producción
```

Las pruebas toman las claves del archivo `.env` y usan una base separada (`almadulce_test`) que se crea y se limpia sola, sin tocar los datos de la base principal. Siguen los casos CP01 a CP28 del plan de pruebas.

## Seguridad

| Requisito | Cómo se cumple |
|---|---|
| Secretos fuera del código | `.env` excluido del repositorio; la aplicación no arranca si falta una variable |
| Inyección SQL | Solo consultas con parámetros y procedimientos almacenados |
| Contraseñas | bcrypt con factor 12; el hash nunca se devuelve |
| Control de acceso | Token JWT y rol verificados en el servidor en cada ruta; un cliente solo ve sus pedidos |
| Validación de entradas | Esquemas Zod en el servidor y restricciones `CHECK` en la base |
| Errores | Mensajes genéricos al usuario; el detalle técnico queda solo en el registro del servidor |
| Base de datos | Usuario `almadulce_app` sin DELETE, DROP ni TRUNCATE |
| Sesión | JWT de 8 horas; mismo mensaje para correo o clave incorrectos; límite de intentos |
| Cabeceras | Helmet (CSP, nosniff, frame-ancestors) |

## Despliegue

- **Producción (AWS):** EC2 con Ubuntu, Nginx y systemd; Amazon RDS for PostgreSQL con TLS; Amazon S3 privado para las fotos; IAM con mínimo privilegio. Los scripts y la configuración están en `deploy/`; `deploy/desplegar-aws.sh` hace la instalación completa en la instancia.
- **Demo (Render):** `render.yaml` publica la aplicación y una base PostgreSQL en el plan gratuito, para que se pueda abrir con un link sin depender de que el servidor de AWS esté encendido. En la demo las fotos se guardan en la base de datos (tabla `fotos`), porque el disco del plan gratuito se borra cada vez que el servicio se reinicia.

---

Proyecto del Taller de Diseño y Desarrollo de Soluciones (TIHI42), INACAP.
