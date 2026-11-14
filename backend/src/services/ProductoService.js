// MODELO - reglas del catálogo (HU03, HU04).
const Producto = require('../models/Producto');
const StorageService = require('./StorageService');
const { AppError } = require('../utils/AppError');

async function conFoto(producto) {
  return { ...producto, foto_url: await StorageService.urlLectura(producto.foto_key) };
}

const ProductoService = {
  // El catálogo público solo muestra productos activos (HU04-C2).
  async catalogo(incluirInactivos = false) {
    const lista = await Producto.catalogo(incluirInactivos);
    return Promise.all(lista.map(conFoto));
  },

  async crear(datos) {
    return conFoto(await Producto.crear(datos));
  },

  async actualizar(id, datos) {
    const producto = await Producto.actualizar(id, datos);
    if (!producto) throw new AppError(404, 'El producto no existe');
    return conFoto(producto);
  },

  // Desactivar no borra: el producto se conserva en los pedidos anteriores (HU03-C2).
  async cambiarActivo(id, activo) {
    const producto = await Producto.cambiarActivo(id, activo);
    if (!producto) throw new AppError(404, 'El producto no existe');
    return conFoto(producto);
  },

  urlSubida(tipo) {
    return StorageService.urlSubida(tipo);
  },
};

module.exports = ProductoService;
