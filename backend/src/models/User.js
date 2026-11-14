// MODELO - persistencia de usuarios. Solo consultas con parámetros ($1, $2): SEC-01.
const db = require('../config/db');
const { traducirErrorBD } = require('../utils/AppError');

const CAMPOS = 'id, nombre, correo, telefono, rol, activo, creado_en';

const User = {
  async buscarPorCorreo(correo) {
    const { rows } = await db.query(`SELECT ${CAMPOS}, clave_hash FROM usuarios WHERE correo = $1`, [correo]);
    return rows[0] || null;
  },

  async buscarPorId(id) {
    const { rows } = await db.query(`SELECT ${CAMPOS} FROM usuarios WHERE id = $1`, [id]);
    return rows[0] || null;
  },

  async listar(rol) {
    const { rows } = await db.query(
      `SELECT ${CAMPOS} FROM usuarios WHERE ($1::varchar IS NULL OR rol = $1) ORDER BY activo DESC, nombre`,
      [rol ?? null],
    );
    return rows;
  },

  async crear({ nombre, correo, telefono, claveHash, rol }) {
    try {
      const { rows } = await db.query(
        `INSERT INTO usuarios (nombre, correo, telefono, clave_hash, rol)
         VALUES ($1, $2, $3, $4, $5) RETURNING ${CAMPOS}`,
        [nombre, correo, telefono ?? null, claveHash, rol],
      );
      return rows[0];
    } catch (err) {
      throw traducirErrorBD(err);
    }
  },

  async cambiarActivo(id, activo) {
    const { rows } = await db.query(
      `UPDATE usuarios SET activo = $2 WHERE id = $1 RETURNING ${CAMPOS}`, [id, activo],
    );
    return rows[0] || null;
  },
};

module.exports = User;
