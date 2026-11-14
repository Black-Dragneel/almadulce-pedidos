import { ESTADOS } from '../services/formato';
import Icono from './Icono';

export function EstadoBadge({ estado }) {
  const e = ESTADOS[estado] || { texto: estado, clase: '' };
  return <span className={`badge ${e.clase}`}>{e.texto}</span>;
}

export function PagoBadge({ pedido }) {
  if (pedido.estado === 'cancelado') return null;
  if (pedido.pagado_completo) return <span className="badge pagado">Pagado</span>;
  if (pedido.pagado > 0) return <span className="badge abono">Con abono</span>;
  return <span className="badge sin-pago">Sin pago</span>;
}

export function Cargando({ texto = 'Cargando…' }) {
  return <div className="cargando"><span className="spinner" />{texto}</div>;
}

export function Vacio({ icono = 'bolsa', titulo, children }) {
  return (
    <div className="vacio">
      <div className="vacio-icono"><Icono nombre={icono} size={28} /></div>
      <h3>{titulo}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}

export function ErrorCaja({ error }) {
  if (!error) return null;
  return <div className="alerta error" role="alert">{error}</div>;
}

export function FotoProducto({ producto, className = '' }) {
  if (producto.foto_url) {
    return <img className={`foto ${className}`} src={producto.foto_url} alt={producto.nombre} loading="lazy" />;
  }
  // Imagen por defecto cuando el producto no tiene foto (HU04-C3).
  const tonos = ['#f6d6dc', '#f8e3c8', '#e5dcf3', '#d8ece2', '#f3d9c9'];
  const tono = tonos[producto.id % tonos.length];
  return (
    <div className={`foto foto-vacia ${className}`} style={{ background: tono }} role="img" aria-label={`${producto.nombre} (sin foto)`}>
      <Icono nombre="torta" size={36} />
    </div>
  );
}

export function Stepper({ valor, onMenos, onMas, max = 100 }) {
  return (
    <div className="stepper">
      <button type="button" onClick={onMenos} aria-label="Quitar uno" disabled={valor <= 0}><Icono nombre="menos" size={16} /></button>
      <span aria-live="polite">{valor}</span>
      <button type="button" onClick={onMas} aria-label="Agregar uno" disabled={valor >= max}><Icono nombre="mas" size={16} /></button>
    </div>
  );
}

export function Modal({ titulo, onCerrar, children }) {
  return (
    <div className="modal-fondo" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="modal-cabecera">
          <h2>{titulo}</h2>
          <button type="button" className="btn-icono" onClick={onCerrar} aria-label="Cerrar"><Icono nombre="x" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Encabezado({ titulo, subtitulo, children }) {
  return (
    <div className="encabezado">
      <div>
        <h1>{titulo}</h1>
        {subtitulo && <p className="sub">{subtitulo}</p>}
      </div>
      {children && <div className="encabezado-acciones">{children}</div>}
    </div>
  );
}
