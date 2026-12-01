// Crea la cuenta de la administradora (dueña) en una base nueva, sin datos de prueba.
// Uso:  npm run crear-admin
// Pide nombre, correo, teléfono y clave por consola. La clave se guarda con bcrypt.
require('dotenv').config({ quiet: true });
const readline = require('readline');
const bcrypt = require('bcrypt');
const { Client } = require('pg');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const lineas = rl[Symbol.asyncIterator]();
async function preguntar(texto) {
  process.stdout.write(texto);
  const { value } = await lineas.next();
  if (!process.stdin.isTTY) process.stdout.write('\n');
  return (value || '').trim();
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Falta DATABASE_URL en el archivo .env');

  console.log('Crear cuenta de administradora para Pedidos Alma Dulce\n');
  const nombre = await preguntar('Nombre: ');
  const correo = (await preguntar('Correo: ')).toLowerCase();
  const telefono = await preguntar('Teléfono (opcional, ej. +56912345678): ');
  const clave = await preguntar('Clave (mínimo 10 caracteres): ');
  rl.close();

  if (nombre.length < 2) throw new Error('El nombre debe tener al menos 2 caracteres');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw new Error('Correo inválido');
  if (clave.length < 10 || clave.length > 72) throw new Error('La clave debe tener entre 10 y 72 caracteres');

  const ssl = process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : false;
  const client = new Client({ connectionString: url, ssl });
  await client.connect();
  try {
    const hash = await bcrypt.hash(clave, 12);
    const r = await client.query(
      `INSERT INTO usuarios (nombre, correo, telefono, clave_hash, rol)
       VALUES ($1, $2, $3, $4, 'administradora') RETURNING id`,
      [nombre, correo, telefono || null, hash],
    );
    console.log(`\nListo. Administradora creada (id ${r.rows[0].id}). Ya puedes iniciar sesión con ${correo}.`);
  } catch (err) {
    if (err.code === '23505') throw new Error('Ya existe un usuario con ese correo');
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  rl.close();
  console.error('No se pudo crear la administradora:', err.message);
  process.exit(1);
});
