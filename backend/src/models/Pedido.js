// MODELO - persistencia de pedidos, pagos, calendario y reportes.
// Las escrituras usan procedimientos almacenados (CALL sp_...) y las lecturas
// usan funciones que devuelven tablas (SELECT * FROM fn_...).
const db = require('../config/db');
const { traducirErrorBD } = require('../utils/AppError');

async function ejecutar(sql, params) {
  try {
    return await db.query(sql, params);
  } catch (err) {
    throw traducirErrorBD(err);
  }
}

const Pedido = {
  async crear({ clienteId, creadoPor, fechaEntrega, canal, notas, items }) {
    const { rows } = await ejecutar(
      'CALL sp_crear_pedido($1, $2, $3, $4, $5, $6::jsonb, NULL)',
      [clienteId, creadoPor, fechaEntrega, canal, notas ?? null, JSON.stringify(items)],
    );
    return rows[0].p_pedido_id;
  },

  async listar({ clienteId = null, estado = null, desde = null, hasta = null } = {}) {
    const { rows } = await ejecutar('SELECT * FROM fn_pedidos_listar($1, $2, $3, $4)', [clienteId, estado, desde, hasta]);
    return rows;
  },

  async obtener(id) {
    const { rows } = await ejecutar('SELECT * FROM fn_pedido_obtener($1)', [id]);
    return rows[0] || null;
  },

  async detalle(id) {
    const { rows } = await ejecutar('SELECT * FROM fn_pedido_detalle($1)', [id]);
    return rows;
  },

  async historial(id) {
    const { rows } = await ejecutar('SELECT * FROM fn_pedido_historial($1)', [id]);
    return rows;
  },

  async pagos(id) {
    const { rows } = await ejecutar('SELECT * FROM fn_pedido_pagos($1)', [id]);
    return rows;
  },

  async cambiarEstado(id, estadoEsperado, estadoNuevo, usuarioId) {
    await ejecutar('CALL sp_cambiar_estado($1, $2, $3, $4)', [id, estadoEsperado, estadoNuevo, usuarioId]);
  },

  async registrarPago({ pedidoId, monto, fecha, medio, usuarioId }) {
    const { rows } = await ejecutar('CALL sp_registrar_pago($1, $2, $3, $4, $5, NULL)', [pedidoId, monto, fecha, medio, usuarioId]);
    return rows[0].p_saldo;
  },

  async calendario(desde, hasta) {
    const { rows } = await ejecutar('SELECT * FROM fn_calendario_entregas($1, $2)', [desde, hasta]);
    return rows;
  },

  async reporteVentas(desde, hasta) {
    const { rows } = await ejecutar('SELECT * FROM fn_reporte_ventas($1, $2)', [desde, hasta]);
    return rows[0];
  },

  async masVendidos(desde, hasta, limite = 5) {
    const { rows } = await ejecutar('SELECT * FROM fn_productos_mas_vendidos($1, $2, $3)', [desde, hasta, limite]);
    return rows;
  },
};

module.exports = Pedido;
