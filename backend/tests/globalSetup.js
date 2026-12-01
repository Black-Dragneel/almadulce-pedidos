// Antes de las pruebas: deja la base de prueba limpia, con el esquema, los
// procedimientos, los permisos y los datos de prueba (el mismo script de producción).
// Toma las claves del archivo .env y usa una base aparte llamada almadulce_test
// (la crea si no existe), así nunca toca los datos de la base principal.
const { execFileSync } = require('child_process');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const { Client } = require('pg');

function conBase(url, base) {
  const u = new URL(url);
  u.pathname = '/' + base;
  return u.toString();
}

module.exports = async () => {
  if (!process.env.DATABASE_ADMIN_URL && !process.env.TEST_DATABASE_ADMIN_URL) {
    throw new Error('Falta DATABASE_ADMIN_URL en el archivo .env');
  }
  const adminUrl = process.env.TEST_DATABASE_ADMIN_URL || conBase(process.env.DATABASE_ADMIN_URL, 'almadulce_test');

  // Crea la base de pruebas si no existe
  const srv = new Client({ connectionString: conBase(adminUrl, 'postgres') });
  await srv.connect();
  const existe = await srv.query("SELECT 1 FROM pg_database WHERE datname = 'almadulce_test'");
  if (existe.rowCount === 0) await srv.query('CREATE DATABASE almadulce_test');
  await srv.end();

  const client = new Client({ connectionString: adminUrl });
  await client.connect();
  await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await client.end();
  execFileSync('node', [path.join(__dirname, '..', 'scripts', 'db-setup.js'), '--seed'], {
    env: { ...process.env, DATABASE_ADMIN_URL: adminUrl, APP_DB_PASSWORD: process.env.APP_DB_PASSWORD || 'dev_app_password_123', DB_SSL: 'false' },
    stdio: 'ignore',
  });
};
