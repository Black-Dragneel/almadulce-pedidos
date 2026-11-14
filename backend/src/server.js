const env = require('./config/env');
const app = require('./app');

app.listen(env.PORT, env.HOST, () => {
  console.log(`Pedidos Alma Dulce escuchando en ${env.HOST}:${env.PORT} (${env.NODE_ENV})`);
});
