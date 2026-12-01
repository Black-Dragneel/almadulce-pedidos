// MODELO - almacenamiento de fotos de productos.
// Producción: Amazon S3 privado. El navegador sube y descarga con URL temporales
// firmadas por el servidor y nunca recibe credenciales de AWS. El servidor usa
// el rol IAM de la instancia EC2 (sin claves en el código ni en el .env).
// Desarrollo: driver "local" que imita el mismo flujo en una carpeta del equipo.
// Demo publicada: driver "db", que guarda la foto en la tabla fotos para que no se pierda
// cuando el servicio gratuito se reinicia.
const crypto = require('crypto');
const path = require('path');
const env = require('../config/env');
const { TIPOS_FOTO, MAX_FOTO_BYTES } = require('../validators/esquemas');

const EXTENSION = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const SEGUNDOS_SUBIDA = 300;      // la URL para subir dura 5 minutos
const SEGUNDOS_LECTURA = 3600;    // la URL para ver la foto dura 1 hora

let s3;
function clienteS3() {
  if (!s3) {
    const { S3Client } = require('@aws-sdk/client-s3');
    s3 = new S3Client({ region: env.AWS_REGION });
  }
  return s3;
}

function nuevaClave(tipo) {
  return `productos/${crypto.randomUUID()}.${EXTENSION[tipo]}`;
}

const StorageService = {
  carpetaLocal: path.join(__dirname, '..', '..', 'uploads-dev'),

  // Devuelve { url, fields, key } para que el navegador suba la foto con un POST de formulario.
  async urlSubida(tipo) {
    if (!TIPOS_FOTO.includes(tipo)) throw new Error('Tipo de foto no permitido');
    const key = nuevaClave(tipo);

    if (env.STORAGE_DRIVER === 's3') {
      const { createPresignedPost } = require('@aws-sdk/s3-presigned-post');
      const { url, fields } = await createPresignedPost(clienteS3(), {
        Bucket: env.S3_BUCKET,
        Key: key,
        Fields: { 'Content-Type': tipo },
        // S3 rechaza la subida si el archivo pesa más de 2 MB o cambia el tipo.
        Conditions: [['content-length-range', 1, MAX_FOTO_BYTES], ['eq', '$Content-Type', tipo]],
        Expires: SEGUNDOS_SUBIDA,
      });
      return { url, fields, key };
    }
    if (env.STORAGE_DRIVER === 'db') return { url: '/api/fotos', fields: { key, 'Content-Type': tipo }, key };
    return { url: '/api/dev-uploads', fields: { key, 'Content-Type': tipo }, key };
  },

  // URL temporal para mostrar una foto (o null si el producto no tiene foto).
  async urlLectura(key) {
    if (!key) return null;
    if (env.STORAGE_DRIVER === 's3') {
      const { GetObjectCommand } = require('@aws-sdk/client-s3');
      const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
      return getSignedUrl(clienteS3(), new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }), { expiresIn: SEGUNDOS_LECTURA });
    }
    if (env.STORAGE_DRIVER === 'db') return `/api/fotos/${key}`;
    return `/api/dev-files/${key}`;
  },

  // Origen de S3, para permitirlo en la política de seguridad de contenido (CSP).
  origenS3() {
    if (env.STORAGE_DRIVER !== 's3') return null;
    return [`https://${env.S3_BUCKET}.s3.${env.AWS_REGION}.amazonaws.com`, `https://${env.S3_BUCKET}.s3.amazonaws.com`];
  },
};

module.exports = StorageService;
