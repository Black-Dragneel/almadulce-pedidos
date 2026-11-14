// Conector único a PostgreSQL. Solo los modelos lo usan.
const fs = require('fs');
const { Pool, types } = require('pg');
const env = require('./env');

// Las columnas DATE se entregan como texto AAAA-MM-DD, sin convertirlas a la zona
// horaria del servidor (evita que una fecha de entrega "se corra" un día).
types.setTypeParser(1082, (valor) => valor);
// SUM y COUNT devuelven BIGINT; los montos del negocio caben en un número de JS.
types.setTypeParser(20, (valor) => Number(valor));

let ssl = false;
if (env.DB_SSL === 'true') {
  // Conexión cifrada con Amazon RDS, verificando el certificado del servidor.
  ssl = env.DB_SSL_CA
    ? { ca: fs.readFileSync(env.DB_SSL_CA, 'utf8'), rejectUnauthorized: true }
    : { rejectUnauthorized: true };
}

const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ssl,
  max: 10,
  idleTimeoutMillis: 30000,
});

pool.on('error', (err) => {
  console.error('[db] error inesperado en el pool:', err.message);
});

module.exports = pool;
