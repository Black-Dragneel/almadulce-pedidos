// CONTROLADOR - pedidos, pagos y calendario (HU05 a HU09).
const PedidoService = require('../services/PedidoService');
const PagoService = require('../services/PagoService');

const PedidoController = {
  async crear(req, res) {
    res.status(201).json(await PedidoService.crear(req.usuario, req.valid.body));
  },

  async listar(req, res) {
    res.json(await PedidoService.listar(req.usuario, req.valid.query));
  },

  async obtener(req, res) {
    res.json(await PedidoService.obtener(req.usuario, req.valid.params.id));
  },

  async cambiarEstado(req, res) {
    res.json(await PedidoService.cambiarEstado(req.usuario, req.valid.params.id, req.valid.body.estado));
  },

  async registrarPago(req, res) {
    res.status(201).json(await PagoService.registrar(req.usuario, req.valid.params.id, req.valid.body));
  },

  async calendario(req, res) {
    const { desde, hasta } = req.valid.query;
    res.json(await PedidoService.calendario(desde, hasta));
  },
};

module.exports = PedidoController;
