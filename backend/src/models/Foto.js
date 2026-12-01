// MODELO - fotos de productos guardadas en la base (driver "db" de la demo publicada).
const db = require('../config/db');

const Foto = {
  async guardar(clave, tipo, datos) {
    await db.query('INSERT INTO fotos (clave, tipo, datos) VALUES ($1, $2, $3)', [clave, tipo, datos]);
  },

  async obtener(clave) {
    const { rows } = await db.query('SELECT tipo, datos FROM fotos WHERE clave = $1', [clave]);
    return rows[0] || null;
  },
};

module.exports = Foto;
