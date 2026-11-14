// MODELO - reglas de administración de usuarios (HU02).
const crypto = require('crypto');
const User = require('../models/User');
const AuthService = require('./AuthService');
const { AppError } = require('../utils/AppError');

const UsuarioService = {
  listar(rol) {
    return User.listar(rol);
  },

  // Lista reducida de clientes activos, para que la ayudante elija a quién registrar un pedido.
  async clientes() {
    const lista = await User.listar('cliente');
    return lista.filter((u) => u.activo).map(({ id, nombre, correo, telefono }) => ({ id, nombre, correo, telefono }));
  },

  async crear(datos) {
    if (await User.buscarPorCorreo(datos.correo)) {
      throw new AppError(409, 'Ya existe un usuario con ese correo');
    }
    const claveHash = await AuthService.hashClave(datos.clave);
    return User.crear({ ...datos, claveHash });
  },

  // Cliente creado por la ayudante o la administradora al ingresar un pedido de WhatsApp o Instagram.
  // Queda con una clave aleatoria que nadie conoce: no puede iniciar sesión hasta que la
  // administradora le cree un acceso. Solo puede tener rol cliente.
  async crearClienteRapido({ nombre, telefono, correo }) {
    if (correo && await User.buscarPorCorreo(correo)) {
      throw new AppError(409, 'Ya existe un usuario con ese correo');
    }
    const claveHash = await AuthService.hashClave(crypto.randomBytes(32).toString('hex'));
    const u = await User.crear({ nombre, correo: correo ?? null, telefono, claveHash, rol: 'cliente' });
    return { id: u.id, nombre: u.nombre, correo: u.correo, telefono: u.telefono };
  },

  async cambiarActivo(solicitante, id, activo) {
    if (solicitante.id === id && !activo) {
      throw new AppError(409, 'No puedes desactivar tu propia cuenta');
    }
    const usuario = await User.cambiarActivo(id, activo);
    if (!usuario) throw new AppError(404, 'El usuario no existe');
    return usuario;
  },
};

module.exports = UsuarioService;
