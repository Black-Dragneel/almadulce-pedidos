// VISTA - único punto de contacto con la API. No contiene reglas de negocio.
const BASE = '/api';
const CLAVE_SESION = 'almadulce.sesion';

export function leerSesion() {
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE_SESION)) || null;
  } catch {
    return null;
  }
}

export function guardarSesion(sesion) {
  if (sesion) sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
  else sessionStorage.removeItem(CLAVE_SESION);
}

let alVencerSesion = () => {};
export function onSesionVencida(fn) {
  alVencerSesion = fn;
}

export class ApiError extends Error {
  constructor(status, mensaje, detalles) {
    super(mensaje);
    this.status = status;
    this.detalles = detalles;
  }
}

async function pedir(metodo, ruta, cuerpo) {
  const sesion = leerSesion();
  const headers = { Accept: 'application/json' };
  if (cuerpo !== undefined) headers['Content-Type'] = 'application/json';
  if (sesion?.token) headers.Authorization = `Bearer ${sesion.token}`;

  let res;
  try {
    res = await fetch(BASE + ruta, { method: metodo, headers, body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined });
  } catch {
    throw new ApiError(0, 'No hay conexión con el servidor');
  }

  const datos = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && sesion?.token) alVencerSesion();
    const detalle = datos?.detalles?.[0]?.mensaje;
    throw new ApiError(res.status, detalle || datos?.error || 'Ocurrió un error', datos?.detalles);
  }
  return datos;
}

const qs = (obj) => {
  const p = new URLSearchParams(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const api = {
  login: (correo, clave) => pedir('POST', '/auth/login', { correo, clave }),
  registro: (datos) => pedir('POST', '/auth/registro', datos),

  catalogo: () => pedir('GET', '/productos'),
  productosTodos: () => pedir('GET', '/productos/todos'),
  crearProducto: (d) => pedir('POST', '/productos', d),
  actualizarProducto: (id, d) => pedir('PUT', `/productos/${id}`, d),
  activarProducto: (id, activo) => pedir('PATCH', `/productos/${id}/${activo ? 'activar' : 'desactivar'}`),

  // Sube la foto directo al almacenamiento (S3) con la URL temporal que firma el servidor.
  async subirFoto(archivo) {
    const { url, fields, key } = await pedir('POST', '/productos/foto/url-subida', { tipo: archivo.type, tamano: archivo.size });
    const form = new FormData();
    Object.entries(fields).forEach(([k, v]) => form.append(k, v));
    form.append('file', archivo);
    // Si la foto se sube al mismo servidor (demo), va con la sesión; a S3 nunca se envía el token.
    const sesion = leerSesion();
    const headers = url.startsWith('/') && sesion?.token ? { Authorization: `Bearer ${sesion.token}` } : undefined;
    const res = await fetch(url, { method: 'POST', body: form, headers });
    if (!res.ok) throw new ApiError(res.status, 'No se pudo subir la foto. Usa JPG, PNG o WebP de hasta 2 MB');
    return key;
  },

  usuarios: (rol) => pedir('GET', `/usuarios${qs({ rol })}`),
  clientes: () => pedir('GET', '/usuarios/clientes'),
  crearClienteRapido: (d) => pedir('POST', '/usuarios/clientes', d),
  crearUsuario: (d) => pedir('POST', '/usuarios', d),
  activarUsuario: (id, activo) => pedir('PATCH', `/usuarios/${id}/${activo ? 'activar' : 'desactivar'}`),

  pedidos: (filtros = {}) => pedir('GET', `/pedidos${qs(filtros)}`),
  pedido: (id) => pedir('GET', `/pedidos/${id}`),
  crearPedido: (d) => pedir('POST', '/pedidos', d),
  cambiarEstado: (id, estado) => pedir('PATCH', `/pedidos/${id}/estado`, { estado }),
  registrarPago: (id, d) => pedir('POST', `/pedidos/${id}/pagos`, d),

  calendario: (desde, hasta) => pedir('GET', `/calendario${qs({ desde, hasta })}`),
  reporteVentas: (desde, hasta) => pedir('GET', `/reportes/ventas${qs({ desde, hasta })}`),
};
