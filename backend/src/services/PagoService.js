// MODELO - reglas de abonos y pagos (HU08).
const Pedido = require('../models/Pedido');
const { AppError } = require('../utils/AppError');
const { hoyNegocio } = require('../utils/fechas');

// Regla pura (se prueba sin base de datos): el abono no puede superar el saldo.
function validarAbono({ estado, saldo }, monto) {
  if (estado === 'cancelado') throw new AppError(409, 'No se pueden registrar pagos en un pedido cancelado');
  if (saldo <= 0) throw new AppError(409, 'El pedido ya está pagado');
  if (monto > saldo) throw new AppError(409, `El abono supera el saldo pendiente ($${saldo.toLocaleString('es-CL')})`);
}

const PagoService = {
  validarAbono,

  async registrar(usuario, pedidoId, { monto, fecha, medio }) {
    if (fecha > hoyNegocio()) throw new AppError(400, 'La fecha del pago no puede ser futura');
    const pedido = await Pedido.obtener(pedidoId);
    if (!pedido) throw new AppError(404, 'El pedido no existe');
    validarAbono(pedido, monto);

    const saldo = await Pedido.registrarPago({ pedidoId, monto, fecha, medio, usuarioId: usuario.id });
    return { pedido_id: pedidoId, saldo, pagado_completo: saldo === 0 };
  },
};

module.exports = PagoService;
