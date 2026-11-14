// Error controlado del negocio: lleva el código HTTP y un mensaje seguro para el usuario.
class AppError extends Error {
  constructor(status, mensaje, detalles) {
    super(mensaje);
    this.status = status;
    this.detalles = detalles;
  }
}

// Traduce los errores propios de los procedimientos almacenados (AD400, AD404, AD409)
// y algunos de PostgreSQL a errores controlados. El resto se deja pasar como error interno.
function traducirErrorBD(err) {
  const mapa = { AD400: 400, AD404: 404, AD409: 409 };
  if (mapa[err.code]) return new AppError(mapa[err.code], err.message);
  if (err.code === '23505') return new AppError(409, 'El registro ya existe');
  if (err.code === '23503') return new AppError(400, 'Hace referencia a un registro que no existe');
  if (err.code === '23514') return new AppError(400, 'Un dato no cumple las reglas del sistema');
  return err;
}

module.exports = { AppError, traducirErrorBD };
