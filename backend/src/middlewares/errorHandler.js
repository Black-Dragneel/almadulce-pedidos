// Manejo central de errores (SEC-05): el usuario recibe un mensaje genérico,
// sin trazas, consultas ni nombres de tablas. El detalle técnico queda solo en el log del servidor.
const { AppError, traducirErrorBD } = require('../utils/AppError');

function noEncontrado(_req, _res, next) {
  next(new AppError(404, 'Recurso no encontrado'));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El formato de los datos enviados no es válido' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Los datos enviados son demasiado grandes' });
  }

  const controlado = err instanceof AppError ? err : traducirErrorBD(err);
  if (controlado instanceof AppError) {
    const cuerpo = { error: controlado.message };
    if (controlado.detalles) cuerpo.detalles = controlado.detalles;
    return res.status(controlado.status).json(cuerpo);
  }

  console.error(`[error] ${req.method} ${req.originalUrl}:`, err);
  res.status(500).json({ error: 'Ocurrió un error inesperado. Intenta nuevamente' });
}

module.exports = { noEncontrado, errorHandler };
