// CONTROLADOR - usuarios (HU02).
const UsuarioService = require('../services/UsuarioService');

const UsuarioController = {
  async listar(req, res) {
    res.json(await UsuarioService.listar(req.valid.query.rol));
  },

  async clientes(_req, res) {
    res.json(await UsuarioService.clientes());
  },

  async crearClienteRapido(req, res) {
    res.status(201).json(await UsuarioService.crearClienteRapido(req.valid.body));
  },

  async crear(req, res) {
    res.status(201).json(await UsuarioService.crear(req.valid.body));
  },

  async desactivar(req, res) {
    res.json(await UsuarioService.cambiarActivo(req.usuario, req.valid.params.id, false));
  },

  async activar(req, res) {
    res.json(await UsuarioService.cambiarActivo(req.usuario, req.valid.params.id, true));
  },
};

module.exports = UsuarioController;
