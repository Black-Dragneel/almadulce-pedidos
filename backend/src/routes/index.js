// RUTAS - cada ruta declara qué roles pueden usarla y con qué esquema se validan sus datos.
const express = require('express');
const rateLimit = require('express-rate-limit');
const { authenticate, requireRole } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const s = require('../validators/esquemas');
const AuthController = require('../controllers/AuthController');
const UsuarioController = require('../controllers/UsuarioController');
const ProductoController = require('../controllers/ProductoController');
const PedidoController = require('../controllers/PedidoController');
const ReporteController = require('../controllers/ReporteController');
const env = require('../config/env');

const router = express.Router();
const ADMIN = 'administradora';
const AYUDANTE = 'ayudante';
const CLIENTE = 'cliente';

// Limita los intentos FALLIDOS de inicio de sesión (10 cada 15 minutos por IP)
// para frenar ataques de fuerza bruta sin bloquear a quien ingresa bien.
const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === 'test' ? 1000 : 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Espera unos minutos e intenta de nuevo' },
});

// Limita la creación de cuentas desde una misma IP (5 por hora) para evitar registros masivos.
const limiteRegistro = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.NODE_ENV === 'test' ? 1000 : 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Se crearon demasiadas cuentas desde esta conexión. Intenta más tarde' },
});

// Autenticación (HU01) y registro público de clientes
router.post('/auth/login', limiteLogin, validate({ body: s.loginSchema }), AuthController.login);
router.post('/auth/registro', limiteRegistro, validate({ body: s.registroSchema }), AuthController.registro);
router.get('/auth/perfil', authenticate, AuthController.perfil);

// Usuarios (HU02) - solo administradora; la lista de clientes también para la ayudante (HU06)
router.get('/usuarios', authenticate, requireRole(ADMIN), validate({ query: s.listarUsuariosSchema }), UsuarioController.listar);
router.get('/usuarios/clientes', authenticate, requireRole(ADMIN, AYUDANTE), UsuarioController.clientes);
router.post('/usuarios/clientes', authenticate, requireRole(ADMIN, AYUDANTE), validate({ body: s.clienteRapidoSchema }), UsuarioController.crearClienteRapido);
router.post('/usuarios', authenticate, requireRole(ADMIN), validate({ body: s.crearUsuarioSchema }), UsuarioController.crear);
router.patch('/usuarios/:id/desactivar', authenticate, requireRole(ADMIN), validate({ params: s.idParam }), UsuarioController.desactivar);
router.patch('/usuarios/:id/activar', authenticate, requireRole(ADMIN), validate({ params: s.idParam }), UsuarioController.activar);

// Productos (HU03, HU04) - el catálogo es público; administrarlo es solo de la administradora
router.get('/productos', ProductoController.catalogo);
router.get('/productos/todos', authenticate, requireRole(ADMIN), ProductoController.todos);
router.post('/productos/foto/url-subida', authenticate, requireRole(ADMIN), validate({ body: s.urlSubidaSchema }), ProductoController.urlSubida);
router.post('/productos', authenticate, requireRole(ADMIN), validate({ body: s.productoSchema }), ProductoController.crear);
router.put('/productos/:id', authenticate, requireRole(ADMIN), validate({ params: s.idParam, body: s.productoSchema }), ProductoController.actualizar);
router.patch('/productos/:id/desactivar', authenticate, requireRole(ADMIN), validate({ params: s.idParam }), ProductoController.desactivar);
router.patch('/productos/:id/activar', authenticate, requireRole(ADMIN), validate({ params: s.idParam }), ProductoController.activar);

// Pedidos (HU05, HU06, HU07)
router.post('/pedidos', authenticate, requireRole(CLIENTE, AYUDANTE, ADMIN), validate({ body: s.crearPedidoSchema }), PedidoController.crear);
router.get('/pedidos', authenticate, validate({ query: s.listarPedidosSchema }), PedidoController.listar);
router.get('/pedidos/:id', authenticate, validate({ params: s.idParam }), PedidoController.obtener);
router.patch('/pedidos/:id/estado', authenticate, requireRole(AYUDANTE, ADMIN), validate({ params: s.idParam, body: s.cambiarEstadoSchema }), PedidoController.cambiarEstado);

// Pagos (HU08)
router.post('/pedidos/:id/pagos', authenticate, requireRole(AYUDANTE, ADMIN), validate({ params: s.idParam, body: s.pagoSchema }), PedidoController.registrarPago);

// Calendario (HU09) y reporte (HU10) - solo administradora
router.get('/calendario', authenticate, requireRole(ADMIN), validate({ query: s.rangoFechasSchema }), PedidoController.calendario);
router.get('/reportes/ventas', authenticate, requireRole(ADMIN), validate({ query: s.rangoFechasSchema }), ReporteController.ventas);

module.exports = router;
