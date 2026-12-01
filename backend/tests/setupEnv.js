// Variables para las pruebas: base de datos de prueba separada (almadulce_test),
// con el mismo usuario y clave de la aplicación definidos en el archivo .env.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

function conBase(url, base) {
  const u = new URL(url);
  u.pathname = '/' + base;
  return u.toString();
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL
  || (process.env.DATABASE_URL
    ? conBase(process.env.DATABASE_URL, 'almadulce_test')
    : 'postgres://almadulce_app:dev_app_password_123@localhost:5432/almadulce_test');
process.env.DB_SSL = 'false';
process.env.JWT_SECRET = 'secreto_de_pruebas_con_mas_de_32_caracteres_0000';
process.env.STORAGE_DRIVER = 'local';
