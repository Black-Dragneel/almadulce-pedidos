// Antes de las pruebas: deja la base de prueba limpia, con el esquema, los
// procedimientos, los permisos y los datos de prueba (el mismo script de producción).
const { execFileSync } = require('child_process');
const path = require('path');
const { Client } = require('pg');

module.exports = async () => {
  const adminUrl = process.env.TEST_DATABASE_ADMIN_URL || 'postgres://postgres@localhost:5432/almadulce_test';
  const client = new Client({ connectionString: adminUrl });
  await client.connect();
  await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  await client.end();
  execFileSync('node', [path.join(__dirname, '..', 'scripts', 'db-setup.js'), '--seed'], {
    env: { ...process.env, DATABASE_ADMIN_URL: adminUrl, APP_DB_PASSWORD: process.env.APP_DB_PASSWORD || 'dev_app_password_123', DB_SSL: 'false' },
    stdio: 'ignore',
  });
};
