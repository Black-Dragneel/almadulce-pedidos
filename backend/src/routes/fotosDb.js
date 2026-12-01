// RUTAS - fotos de productos guardadas en la base (driver "db", usado en la demo publicada).
// Subir: solo la administradora, con sesión válida. Ver: público, porque el catálogo es público.
const express = require('express');
const multer = require('multer');
const Foto = require('../models/Foto');
const { authenticate, requireRole } = require('../middlewares/auth');
const { TIPOS_FOTO, MAX_FOTO_BYTES } = require('../validators/esquemas');

// Firma real del archivo: evita que se suba algo disfrazado de imagen.
const FIRMAS = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP',
};
const CLAVE = /^productos\/[a-f0-9-]+\.(jpg|png|webp)$/;

const router = express.Router();
const subir = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FOTO_BYTES, files: 1 } });

router.post('/fotos', authenticate, requireRole('administradora'), (req, res, next) => {
  subir.single('file')(req, res, async (err) => {
    if (err) return res.status(400).json({ error: 'La foto no puede superar 2 MB' });
    const { key } = req.body;
    const tipo = req.body['Content-Type'];
    if (!req.file || !TIPOS_FOTO.includes(tipo) || !CLAVE.test(key || '') || !FIRMAS[tipo](req.file.buffer)) {
      return res.status(400).json({ error: 'Archivo no permitido' });
    }
    try {
      await Foto.guardar(key, tipo, req.file.buffer);
      res.status(204).end();
    } catch (e) {
      next(e);
    }
  });
});

router.get('/fotos/productos/:archivo', async (req, res, next) => {
  try {
    const clave = `productos/${req.params.archivo}`;
    if (!CLAVE.test(clave)) return res.status(404).json({ error: 'Foto no encontrada' });
    const foto = await Foto.obtener(clave);
    if (!foto) return res.status(404).json({ error: 'Foto no encontrada' });
    res.set('Content-Type', foto.tipo);
    res.set('Cache-Control', 'public, max-age=86400, immutable');
    res.send(foto.datos);
  } catch (e) {
    next(e);
  }
});

module.exports = router;
