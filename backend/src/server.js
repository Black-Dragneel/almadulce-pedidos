const { exec } = require('child_process');
const env = require('./config/env');
const app = require('./app');

// Abre el navegador del computador (solo con "npm start" en desarrollo, nunca en el servidor).
function abrirNavegador(url) {
  const comando = process.platform === 'win32' ? `start "" "${url}"`
    : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
  exec(comando, () => {});
}

app.listen(env.PORT, env.HOST, () => {
  const url = `http://localhost:${env.PORT}`;
  console.log(`Pedidos Alma Dulce escuchando en ${url} (${env.NODE_ENV})`);
  if (process.argv.includes('--abrir') && env.NODE_ENV !== 'production') abrirNavegador(url);
});