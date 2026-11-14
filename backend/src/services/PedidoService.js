// MODELO - reglas de negocio de los pedidos (HU05, HU06, HU07, HU09).
const Pedido = require('../models/Pedido');
const User = require('../models/User');
const { AppError } = require('../utils/AppError');
const { hoyNegocio, diasEntre } = require('../utils/fechas');

// Transiciones permitidas. Entregado y Cancelado son estados finales.
const TRANSICIONES = {
  pendiente: ['en_preparacion', 'cancelado'],
  en_preparacion: ['entregado', 'cancelado'],
  entregado: [],
  cancelado: [],
};

function validarTransicion(actual, nuevo) {
  if (!TRANSICIONES[actual] || TRANSICIONES[actual].length === 0) {
    throw new AppError(409, 'El pedido ya está cerrado y no puede cambiar de estado');
  }
  if (!TRANSICIONES[actual].includes(nuevo)) {
    throw new AppError(409, `No se puede pasar de "${actual}" a "${nuevo}"`);
  }
}

// Si el mismo producto viene dos veces, se suman las cantidades.
function agruparItems(items) {
  const mapa = new Map();
  for (const { producto_id, cantidad } of items) {
    mapa.set(producto_id, (mapa.get(producto_id) || 0) + cantidad);
  }
  const agrupados = [...mapa].map(([producto_id, cantidad]) => ({ producto_id, cantidad }));
  if (agrupados.some((i) => i.cantidad > 100)) {
    throw new AppError(400, 'La cantidad máxima por producto es 100');
  }
  return agrupados;
}

const esPersonal = (rol) => rol === 'administradora' || rol === 'ayudante';

const PedidoService = {
  TRANSICIONES,
  validarTransicion,
  agruparItems,

  async crear(usuario, datos) {
    let clienteId;
    let canal;

    if (usuario.rol === 'cliente') {
      // Un cliente solo puede crear pedidos para sí mismo (SEC-03).
      if (datos.cliente_id && datos.cliente_id !== usuario.id) {
        throw new AppError(403, 'Solo puedes crear pedidos a tu nombre');
      }
      clienteId = usuario.id;
      canal = 'web';
    } else {
      // La ayudante o la administradora deben indicar el cliente (HU06-C2).
      if (!datos.cliente_id) throw new AppError(400, 'Indica a qué cliente pertenece el pedido');
      const cliente = await User.buscarPorId(datos.cliente_id);
      if (!cliente || cliente.rol !== 'cliente' || !cliente.activo) {
        throw new AppError(400, 'El cliente indicado no existe o no está activo');
      }
      clienteId = cliente.id;
      canal = datos.canal || 'otro';
    }

    if (datos.fecha_entrega < hoyNegocio()) {
      throw new AppError(400, 'La fecha de entrega no puede ser anterior a hoy');
    }

    const id = await Pedido.crear({
      clienteId,
      creadoPor: usuario.id,
      fechaEntrega: datos.fecha_entrega,
      canal,
      notas: datos.notas,
      items: agruparItems(datos.items),
    });
    return this.obtener(usuario, id);
  },

  async listar(usuario, filtros) {
    // El cliente solo ve sus propios pedidos; la ayudante y la administradora ven todos.
    const clienteId = usuario.rol === 'cliente' ? usuario.id : null;
    return Pedido.listar({ clienteId, ...filtros });
  },

  async obtener(usuario, id) {
    const pedido = await Pedido.obtener(id);
    if (!pedido) throw new AppError(404, 'El pedido no existe');
    if (usuario.rol === 'cliente' && pedido.cliente_id !== usuario.id) {
      throw new AppError(403, 'No tienes permiso para ver este pedido');
    }
    const [detalle, historial, pagos] = await Promise.all([
      Pedido.detalle(id), Pedido.historial(id), Pedido.pagos(id),
    ]);
    if (!esPersonal(usuario.rol)) {
      // Al cliente no se le muestra quién registró cada movimiento.
      delete pedido.creado_por;
      delete pedido.creado_por_nombre;
      return { ...pedido, detalle, historial: historial.map(({ usuario: _u, ...h }) => h), pagos: pagos.map(({ registrado_por: _r, ...p }) => p) };
    }
    return { ...pedido, detalle, historial, pagos };
  },

  async cambiarEstado(usuario, id, nuevo) {
    const pedido = await Pedido.obtener(id);
    if (!pedido) throw new AppError(404, 'El pedido no existe');
    validarTransicion(pedido.estado, nuevo);
    await Pedido.cambiarEstado(id, pedido.estado, nuevo, usuario.id);
    return this.obtener(usuario, id);
  },

  async calendario(desde, hasta) {
    if (desde > hasta) throw new AppError(400, 'La fecha "desde" debe ser anterior a "hasta"');
    if (diasEntre(desde, hasta) > 62) throw new AppError(400, 'El calendario muestra como máximo 62 días');
    return Pedido.calendario(desde, hasta);
  },
};

module.exports = PedidoService;
