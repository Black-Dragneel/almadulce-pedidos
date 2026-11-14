// CONTROLADOR - catálogo y productos (HU03, HU04).
const ProductoService = require('../services/ProductoService');

const ProductoController = {
  async catalogo(_req, res) {
    res.json(await ProductoService.catalogo(false));
  },

  async todos(_req, res) {
    res.json(await ProductoService.catalogo(true));
  },

  async crear(req, res) {
    res.status(201).json(await ProductoService.crear(req.valid.body));
  },

  async actualizar(req, res) {
    res.json(await ProductoService.actualizar(req.valid.params.id, req.valid.body));
  },

  async desactivar(req, res) {
    res.json(await ProductoService.cambiarActivo(req.valid.params.id, false));
  },

  async activar(req, res) {
    res.json(await ProductoService.cambiarActivo(req.valid.params.id, true));
  },

  async urlSubida(req, res) {
    res.json(await ProductoService.urlSubida(req.valid.body.tipo));
  },
};

module.exports = ProductoController;
