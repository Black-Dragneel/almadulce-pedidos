// Crea la base de datos completa: tablas, procedimientos, usuario de la
// aplicación con permisos mínimos y (opcional) los datos de prueba.
//
// Uso:  npm run db:setup              -> esquema + procedimientos + permisos
//       npm run db:setup -- --seed    -> además carga los datos de prueba
//       node scripts/db-setup.js --seed-si-vacia -> datos de prueba solo si la base está vacía (demo)
//
// Usa DATABASE_ADMIN_URL (usuario administrador de la base, por ejemplo el
// usuario maestro de Amazon RDS) y APP_DB_PASSWORD (clave de almadulce_app).
require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

async function main() {
  const adminUrl = process.env.DATABASE_ADMIN_URL;
  const appPassword = process.env.APP_DB_PASSWORD;
  if (!adminUrl || !appPassword || appPassword.length < 12) {
    console.error('Faltan DATABASE_ADMIN_URL o APP_DB_PASSWORD (mínimo 12 caracteres) en .env');
    process.exit(1);
  }

  const ssl = process.env.DB_SSL === 'true'
    ? { rejectUnauthorized: true, ...(process.env.DB_SSL_CA ? { ca: fs.readFileSync(process.env.DB_SSL_CA, 'utf8') } : {}) }
    : false;
  const client = new Client({ connectionString: adminUrl, ssl });
  await client.connect();

  const dir = path.join(__dirname, '..', 'src', 'db');
  const correr = async (archivo) => {
    console.log(`-> ${archivo}`);
    await client.query(fs.readFileSync(path.join(dir, archivo), 'utf8'));
  };

  try {
    await correr('01_esquema.sql');
    await correr('02_procedimientos.sql');

    // Usuario de la aplicación: se crea aquí para no escribir su clave en un .sql
    const existe = await client.query("SELECT 1 FROM pg_roles WHERE rolname = 'almadulce_app'");
    const clave = client.escapeLiteral(appPassword);
    if (existe.rowCount === 0) {
      await client.query(`CREATE ROLE almadulce_app LOGIN PASSWORD ${clave}`);
      console.log('-> usuario almadulce_app creado');
    } else {
      await client.query(`ALTER ROLE almadulce_app WITH LOGIN PASSWORD ${clave}`);
      console.log('-> usuario almadulce_app actualizado');
    }
    const db = (await client.query('SELECT current_database() AS db')).rows[0].db;
    await client.query(`GRANT CONNECT ON DATABASE ${client.escapeIdentifier(db)} TO almadulce_app`);

    await correr('03_permisos.sql');
    if (process.argv.includes('--seed')) {
      await correr('04_datos_prueba.sql');
    } else if (process.argv.includes('--seed-si-vacia')) {
      // Para la demo publicada: carga los datos de prueba solo la primera vez.
      const { rows } = await client.query('SELECT count(*)::int AS n FROM usuarios');
      if (rows[0].n === 0) await correr('04_datos_prueba.sql');
      else console.log('-> la base ya tiene datos: no se cargan datos de prueba');
    }
    console.log('Base de datos lista.');
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('Error al preparar la base de datos:', err.message);
  process.exit(1);
});
