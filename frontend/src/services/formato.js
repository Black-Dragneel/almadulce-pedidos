const clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });
export const pesos = (n) => clp.format(n || 0);

export const ESTADOS = {
  pendiente: { texto: 'Pendiente', clase: 'pendiente' },
  en_preparacion: { texto: 'En preparación', clase: 'preparacion' },
  entregado: { texto: 'Entregado', clase: 'entregado' },
  cancelado: { texto: 'Cancelado', clase: 'cancelado' },
};

export const CANALES = { web: 'Web', instagram: 'Instagram', whatsapp: 'WhatsApp', otro: 'Otro' };
export const MEDIOS = { transferencia: 'Transferencia', efectivo: 'Efectivo', otro: 'Otro' };
export const ROLES = { administradora: 'Administradora', ayudante: 'Ayudante', cliente: 'Cliente' };

// Fechas AAAA-MM-DD en hora de Chile, sin desfases por zona horaria.
export function hoyISO() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());
}
export function sumarDias(iso, dias) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}
export function fechaLarga(iso) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
}
export function fechaCorta(iso) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
export function fechaHora(ts) {
  return new Date(ts).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Santiago' });
}
export function cuandoEs(iso) {
  const hoy = hoyISO();
  if (iso === hoy) return 'Hoy';
  if (iso === sumarDias(hoy, 1)) return 'Mañana';
  if (iso === sumarDias(hoy, -1)) return 'Ayer';
  return fechaLarga(iso);
}
// Fecha AAAA-MM-DD en hora de Chile a partir de un timestamp (corrige D01: antes se cortaba en UTC).
export function fechaChile(ts) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date(ts));
}
