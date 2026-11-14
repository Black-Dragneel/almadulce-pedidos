const request = require('supertest');
const app = require('../src/app');

const CREDENCIALES = {
  admin: { correo: 'admin@almadulce.cl', clave: 'AlmaDulce#Admin26' },
  ayudante: { correo: 'ayudante@almadulce.cl', clave: 'AlmaDulce#Ayud26' },
  camila: { correo: 'camila@correo.cl', clave: 'AlmaDulce#Cli26' },
  javiera: { correo: 'javiera@correo.cl', clave: 'AlmaDulce#Cli26' },
};

async function tokenDe(quien) {
  const res = await request(app).post('/api/auth/login').send(CREDENCIALES[quien]);
  return res.body.token;
}

// Devuelve una fecha AAAA-MM-DD sumando días a hoy (en hora de Chile).
function fechaEn(dias) {
  const { hoyNegocio } = require('../src/utils/fechas');
  const d = new Date(`${hoyNegocio()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

module.exports = { request, app, tokenDe, fechaEn, CREDENCIALES };
