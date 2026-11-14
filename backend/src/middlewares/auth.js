// authenticate: exige un token válido y vigente (HU01-C4).
// requireRole: exige que el rol del usuario esté permitido en la ruta (SEC-03).
// Ocultar un botón en la interfaz no basta: el permiso se revisa aquí, en el servidor.
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const { AppError } = require('../utils/AppError');

async function authenticate(req, _res, next) {
  const encabezado = req.headers.authorization || '';
  const [tipo, token] = encabezado.split(' ');
  if (tipo !== 'Bearer' || !token) return next(new AppError(401, 'Debes iniciar sesión'));

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return next(new AppError(401, 'Tu sesión venció o no es válida. Inicia sesión de nuevo'));
  }

  // Se consulta el usuario en cada petición: si la administradora lo desactivó
  // o le cambió el rol, el token anterior deja de servir de inmediato.
  const usuario = await User.buscarPorId(Number(payload.sub));
  if (!usuario || !usuario.activo) {
    return next(new AppError(401, 'Tu sesión venció o no es válida. Inicia sesión de nuevo'));
  }
  req.usuario = { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol };
  next();
}

function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.usuario || !roles.includes(req.usuario.rol)) {
      return next(new AppError(403, 'No tienes permiso para realizar esta acción'));
    }
    next();
  };
}

module.exports = { authenticate, requireRole };
