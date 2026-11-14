// MODELO - reporte de ventas por período (HU10). Los pedidos cancelados no se suman.
const Pedido = require('../models/Pedido');
const { AppError } = require('../utils/AppError');
const { diasEntre } = require('../utils/fechas');

const ReporteService = {
  async ventas(desde, hasta) {
    if (desde > hasta) throw new AppError(400, 'La fecha "desde" debe ser anterior a "hasta"');
    if (diasEntre(desde, hasta) > 366) throw new AppError(400, 'El período puede abarcar como máximo un año');
    const [resumen, masVendidos] = await Promise.all([
      Pedido.reporteVentas(desde, hasta),
      Pedido.masVendidos(desde, hasta, 5),
    ]);
    return { desde, hasta, ...resumen, mas_vendidos: masVendidos };
  },
};

module.exports = ReporteService;
