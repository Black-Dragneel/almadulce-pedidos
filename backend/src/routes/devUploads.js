// SOLO DESARROLLO: imita la subida directa a S3 guardando la foto en una carpeta local.
// En producción (STORAGE_DRIVER=s3) esta ruta no se monta.
const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');
const StorageService = require('../services/StorageService');
const { TIPOS_FOTO, MAX_FOTO_BYTES } = require('../validators/esquemas');

const FIRMAS = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP',
};

const router = express.Router();
const subir = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FOTO_BYTES, files: 1 } });

router.post('/dev-uploads', (req, res) => {
  subir.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: 'La foto no puede superar 2 MB' });
    const { key } = req.body;
    const tipo = req.body['Content-Type'];
    if (!req.file || !TIPOS_FOTO.includes(tipo) || !/^productos\/[a-f0-9-]+\.(jpg|png|webp)$/.test(key || '')
        || !FIRMAS[tipo](req.file.buffer)) {
      return res.status(400).json({ error: 'Archivo no permitido' });
    }
    const destino = path.join(StorageService.carpetaLocal, key);
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, req.file.buffer);
    res.status(204).end();
  });
});

router.use('/dev-files', express.static(StorageService.carpetaLocal, { fallthrough: false }));

module.exports = router;
