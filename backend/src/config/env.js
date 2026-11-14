// Carga y valida las variables de entorno (RNF-SEC-01).
// Si falta un secreto o tiene un formato inválido, la aplicación NO arranca.
require('dotenv').config({ quiet: true });
const { z } = require('zod');

const esquema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().startsWith('postgres'),
  DB_SSL: z.enum(['true', 'false']).default('false'),
  DB_SSL_CA: z.string().optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
  JWT_EXPIRES: z.string().default('8h'),
  STORAGE_DRIVER: z.enum(['s3', 'local']).default('local'),
  AWS_REGION: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  TZ_NEGOCIO: z.string().default('America/Santiago'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
}).superRefine((v, ctx) => {
  if (v.STORAGE_DRIVER === 's3' && (!v.AWS_REGION || !v.S3_BUCKET)) {
    ctx.addIssue({ code: 'custom', message: 'Con STORAGE_DRIVER=s3 se requieren AWS_REGION y S3_BUCKET' });
  }
  if (v.NODE_ENV === 'production' && v.STORAGE_DRIVER !== 's3') {
    ctx.addIssue({ code: 'custom', message: 'En producción las fotos deben ir a S3 (STORAGE_DRIVER=s3)' });
  }
});

const resultado = esquema.safeParse(process.env);
if (!resultado.success) {
  console.error('Configuración inválida. Revisa el archivo .env:');
  for (const issue of resultado.error.issues) {
    console.error(` - ${issue.path.join('.') || 'general'}: ${issue.message}`);
  }
  process.exit(1);
}

module.exports = resultado.data;
