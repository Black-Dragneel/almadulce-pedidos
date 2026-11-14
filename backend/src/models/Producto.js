// MODELO - persistencia de productos. La lectura del catálogo usa la función fn_catalogo.
const db = require('../config/db');
const { traducirErrorBD } = require('../utils/AppError');

const Producto = {
  async catalogo(incluirInactivos = false) {
    const { rows } = await db.query('SELECT * FROM fn_catalogo($1)', [incluirInactivos]);
    return rows;
  },

  async buscarPorId(id) {
    const { rows } = await db.query(
      'SELECT id, nombre, descripcion, precio, foto_key, activo FROM productos WHERE id = $1', [id],
    );
    return rows[0] || null;
  },

  async crear({ nombre, descripcion, precio, foto_key }) {
    try {
      const { rows } = await db.query(
        `INSERT INTO productos (nombre, descripcion, precio, foto_key) VALUES ($1, $2, $3, $4)
         RETURNING id, nombre, descripcion, precio, foto_key, activo`,
        [nombre, descripcion ?? null, precio, foto_key ?? null],
      );
      return rows[0];
    } catch (err) {
      throw traducirErrorBD(err);
    }
  },

  async actualizar(id, { nombre, descripcion, precio, foto_key }) {
    try {
      const { rows } = await db.query(
        `UPDATE productos
            SET nombre = $2, descripcion = $3, precio = $4,
                foto_key = COALESCE($5, foto_key), actualizado_en = now()
          WHERE id = $1
          RETURNING id, nombre, descripcion, precio, foto_key, activo`,
        [id, nombre, descripcion ?? null, precio, foto_key ?? null],
      );
      return rows[0] || null;
    } catch (err) {
      throw traducirErrorBD(err);
    }
  },

  async cambiarActivo(id, activo) {
    const { rows } = await db.query(
      `UPDATE productos SET activo = $2, actualizado_en = now() WHERE id = $1
       RETURNING id, nombre, descripcion, precio, foto_key, activo`, [id, activo],
    );
    return rows[0] || null;
  },
};

module.exports = Producto;
