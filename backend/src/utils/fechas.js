const env = require('../config/env');

// Fecha de hoy (AAAA-MM-DD) en la zona horaria del negocio, no en la del servidor.
// En AWS el servidor corre en UTC; sin esto, después de las 21:00 en Chile
// el sistema creería que ya es "mañana".
function hoyNegocio(fecha = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: env.TZ_NEGOCIO, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(fecha);
}

// Diferencia en días entre dos fechas AAAA-MM-DD.
function diasEntre(desde, hasta) {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86400000);
}

module.exports = { hoyNegocio, diasEntre };
