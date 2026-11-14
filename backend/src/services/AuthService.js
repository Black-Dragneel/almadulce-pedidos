// MODELO - reglas de autenticación (HU01, SEC-02, SEC-09).
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const { AppError } = require('../utils/AppError');

const COSTO_BCRYPT = 12;
// Hash de relleno: si el correo no existe se compara igual contra algo,
// para que la respuesta tarde lo mismo y no revele qué correos están registrados.
const HASH_RELLENO = bcrypt.hashSync('relleno-sin-uso', COSTO_BCRYPT);

const AuthService = {
  hashClave(clave) {
    return bcrypt.hash(clave, COSTO_BCRYPT);
  },

  async login(correo, clave) {
    const usuario = await User.buscarPorCorreo(correo);
    const coincide = await bcrypt.compare(clave, usuario ? usuario.clave_hash : HASH_RELLENO);

    // Mismo mensaje para correo inexistente, clave incorrecta o usuario desactivado (HU01-C2, C3).
    if (!usuario || !coincide || !usuario.activo) {
      throw new AppError(401, 'Credenciales inválidas');
    }

    const token = jwt.sign(
      { sub: String(usuario.id), rol: usuario.rol },
      env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: env.JWT_EXPIRES },
    );
    return {
      token,
      usuario: { id: usuario.id, nombre: usuario.nombre, correo: usuario.correo, rol: usuario.rol },
    };
  },

  // Registro público de clientes: el rol se fija aquí, en el servidor, y no se
  // acepta desde el navegador. Ayudantes y administradoras solo los crea la administradora.
  async registrar({ nombre, correo, telefono, clave }) {
    if (await User.buscarPorCorreo(correo)) {
      throw new AppError(409, 'Ya existe una cuenta con ese correo. Inicia sesión');
    }
    const claveHash = await this.hashClave(clave);
    await User.crear({ nombre, correo, telefono, claveHash, rol: 'cliente' });
    return this.login(correo, clave);
  },
};

module.exports = AuthService;
