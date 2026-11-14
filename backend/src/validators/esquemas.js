// Esquemas Zod de entrada (SEC-04). Cada dato se valida en el servidor
// antes de llegar al Modelo, aunque la interfaz ya lo haya validado.
const { z } = require('zod');

const ROLES = ['administradora', 'ayudante', 'cliente'];
const ESTADOS = ['pendiente', 'en_preparacion', 'entregado', 'cancelado'];
const CANALES = ['web', 'instagram', 'whatsapp', 'otro'];
const MEDIOS = ['efectivo', 'transferencia', 'otro'];
const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FOTO_BYTES = 2 * 1024 * 1024;

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato AAAA-MM-DD')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v),
    'La fecha no existe');
const idParam = z.object({ id: z.coerce.number().int('Identificador inválido').positive('Identificador inválido') });
const texto = (min, max) => z.string().trim().min(min, `Debe tener al menos ${min} caracteres`).max(max, `Máximo ${max} caracteres`);
const textoOpcional = (max) => z.string().trim().max(max, `Máximo ${max} caracteres`).optional()
  .transform((v) => (v === '' ? undefined : v));
const correo = z.string().trim().toLowerCase().max(120, 'Máximo 120 caracteres').pipe(z.email('Correo inválido'));
const precio = z.coerce.number().int('El precio debe ser un número entero').positive('El precio debe ser mayor que 0').max(10000000);
const fotoKey = z.string().max(200).regex(/^[A-Za-z0-9/._-]+$/, 'Clave de foto inválida');

const loginSchema = z.object({
  correo,
  clave: z.string().min(1, 'Ingresa tu clave').max(72),
});

const crearUsuarioSchema = z.object({
  nombre: texto(2, 80),
  correo,
  telefono: z.string().trim().regex(/^\+?[0-9 ]{8,15}$/, 'Teléfono inválido').optional().or(z.literal('').transform(() => undefined)),
  clave: z.string().min(8, 'La clave debe tener al menos 8 caracteres').max(72, 'La clave puede tener hasta 72 caracteres'),
  rol: z.enum(ROLES, 'Rol inválido'),
});

// Registro público: la persona NO elige rol; siempre queda como cliente.
const registroSchema = z.object({
  nombre: texto(2, 80),
  correo,
  telefono: z.string().trim().regex(/^\+?[0-9 ]{8,15}$/, 'Teléfono inválido').optional().or(z.literal('').transform(() => undefined)),
  clave: z.string().min(8, 'La clave debe tener al menos 8 caracteres').max(72, 'La clave puede tener hasta 72 caracteres'),
});

// Cliente rápido: la ayudante lo crea al registrar un pedido de WhatsApp o Instagram.
const clienteRapidoSchema = z.object({
  nombre: texto(2, 80),
  telefono: z.string().trim().regex(/^\+?[0-9 ]{8,15}$/, 'Teléfono inválido'),
  correo: correo.optional().or(z.literal('').transform(() => undefined)),
});

const listarUsuariosSchema = z.object({ rol: z.enum(ROLES).optional() });

const productoSchema = z.object({
  nombre: texto(2, 80),
  descripcion: textoOpcional(300),
  precio,
  foto_key: fotoKey.optional().nullable(),
});

const urlSubidaSchema = z.object({
  tipo: z.enum(TIPOS_FOTO, 'Solo se aceptan fotos JPG, PNG o WebP'),
  tamano: z.coerce.number().int().positive().max(MAX_FOTO_BYTES, 'La foto no puede superar 2 MB'),
});

const crearPedidoSchema = z.object({
  cliente_id: z.coerce.number().int().positive().optional(),
  canal: z.enum(CANALES, 'Canal inválido').optional(),
  fecha_entrega: fecha,
  notas: textoOpcional(300),
  items: z.array(z.object({
    producto_id: z.coerce.number().int().positive('Producto inválido'),
    cantidad: z.number({ error: 'La cantidad debe ser un número' }).int('La cantidad debe ser un número entero')
      .min(1, 'La cantidad mínima es 1').max(100, 'La cantidad máxima es 100'),
  })).min(1, 'El pedido debe tener al menos un producto').max(50, 'El pedido puede tener hasta 50 productos'),
});

const listarPedidosSchema = z.object({
  estado: z.enum(ESTADOS).optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
});

const cambiarEstadoSchema = z.object({ estado: z.enum(ESTADOS, 'Estado inválido') });

const pagoSchema = z.object({
  monto: z.number({ error: 'El monto debe ser un número' }).int('El monto debe ser un número entero').positive('El monto debe ser mayor que 0'),
  fecha,
  medio: z.enum(MEDIOS, 'Medio de pago inválido').default('transferencia'),
});

const rangoFechasSchema = z.object({ desde: fecha, hasta: fecha });

module.exports = {
  ROLES, ESTADOS, CANALES, TIPOS_FOTO, MAX_FOTO_BYTES,
  idParam, loginSchema, crearUsuarioSchema, registroSchema, clienteRapidoSchema, listarUsuariosSchema, productoSchema, urlSubidaSchema,
  crearPedidoSchema, listarPedidosSchema, cambiarEstadoSchema, pagoSchema, rangoFechasSchema,
};
