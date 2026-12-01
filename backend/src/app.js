// Arma la aplicación Express: seguridad, API, archivos de la interfaz y manejo de errores.
const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const env = require('./config/env');
const rutas = require('./routes');
const StorageService = require('./services/StorageService');
const { noEncontrado, errorHandler } = require('./middlewares/errorHandler');

const app = express();
app.disable('x-powered-by');
// Detrás de Nginx: confiar en la IP real que envía el proxy (para el límite de intentos).
if (env.TRUST_PROXY) app.set('trust proxy', env.TRUST_PROXY);

const origenS3 = StorageService.origenS3() || [];
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'blob:', ...origenS3],
      connectSrc: ["'self'", ...origenS3],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      ...(env.NODE_ENV === 'production' ? {} : { upgradeInsecureRequests: null }),
    },
  },
}));
app.use(express.json({ limit: '100kb' }));

app.get('/api/salud', (_req, res) => res.json({ estado: 'ok' }));
if (env.STORAGE_DRIVER === 'local') app.use('/api', require('./routes/devUploads'));
if (env.STORAGE_DRIVER === 'db') app.use('/api', require('./routes/fotosDb'));
app.use('/api', rutas);
app.use('/api', noEncontrado);

// Vista: la interfaz React compilada se sirve desde el mismo servidor.
const dist = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: '1h' }));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use(noEncontrado);
app.use(errorHandler);

module.exports = app;
