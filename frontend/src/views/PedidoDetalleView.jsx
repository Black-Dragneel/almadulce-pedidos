import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api';
import { CANALES, ESTADOS, MEDIOS, fechaCorta, fechaHora, hoyISO, pesos } from '../services/formato';
import { useSesion } from '../context/Sesion';
import { useAvisos } from '../context/Avisos';
import { Cargando, ErrorCaja, EstadoBadge, Modal, PagoBadge } from '../components/Comunes';
import Icono from '../components/Icono';

// Solo para mostrar los botones adecuados; la regla real la valida el servidor (PedidoService).
const SIGUIENTES = {
  pendiente: [{ estado: 'en_preparacion', texto: 'Pasar a En preparación', clase: 'btn-primario' }],
  en_preparacion: [{ estado: 'entregado', texto: 'Marcar como entregado', clase: 'btn-primario' }],
};
const PASOS = ['pendiente', 'en_preparacion', 'entregado'];

export default function PedidoDetalleView() {
  const { id } = useParams();
  const { usuario } = useSesion();
  const esPersonal = usuario.rol !== 'cliente';
  const avisar = useAvisos();
  const [pedido, setPedido] = useState(null);
  const [error, setError] = useState(null);
  const [confirmarCancelar, setConfirmarCancelar] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(() => api.pedido(id).then(setPedido).catch((e) => setError(e.message)), [id]);
  useEffect(() => { cargar(); }, [cargar]);

  async function cambiarEstado(nuevo) {
    setOcupado(true);
    try {
      setPedido(await api.cambiarEstado(id, nuevo));
      avisar(`Pedido ${ESTADOS[nuevo].texto.toLowerCase()}`);
    } catch (e) {
      avisar(e.message, 'error');
    } finally {
      setOcupado(false);
      setConfirmarCancelar(false);
    }
  }

  if (error) return <><VolverLink /><ErrorCaja error={error} /></>;
  if (!pedido) return <Cargando />;

  const cerrado = pedido.estado === 'entregado' || pedido.estado === 'cancelado';
  const porcentaje = pedido.total ? Math.min(100, Math.round((pedido.pagado / pedido.total) * 100)) : 0;

  return (
    <>
      <VolverLink />
      <div className="detalle-cabecera">
        <div>
          <span className="eyebrow">Pedido #{pedido.id}</span>
          <h1>{esPersonal ? pedido.cliente_nombre : `Entrega el ${fechaCorta(pedido.fecha_entrega)}`}</h1>
          <div className="badges"><EstadoBadge estado={pedido.estado} /><PagoBadge pedido={pedido} /></div>
        </div>
        {esPersonal && !cerrado && (
          <div className="acciones">
            {SIGUIENTES[pedido.estado]?.map((s) => (
              <button key={s.estado} className={`btn ${s.clase}`} disabled={ocupado} onClick={() => cambiarEstado(s.estado)}>
                <Icono nombre="check" size={18} />{s.texto}
              </button>
            ))}
            <button className="btn btn-peligro-suave" disabled={ocupado} onClick={() => setConfirmarCancelar(true)}>Cancelar pedido</button>
          </div>
        )}
      </div>

      {pedido.estado !== 'cancelado' && (
        <ol className="progreso" aria-label="Avance del pedido">
          {PASOS.map((p, i) => {
            const actual = PASOS.indexOf(pedido.estado);
            return <li key={p} className={i < actual ? 'hecho' : i === actual ? 'actual' : ''}><span>{i < actual ? <Icono nombre="check" size={14} /> : i + 1}</span>{ESTADOS[p].texto}</li>;
          })}
        </ol>
      )}

      <div className="dos-columnas">
        <div className="columna">
          <section className="panel">
            <h2>Productos</h2>
            <table className="tabla">
              <thead><tr><th>Producto</th><th className="num">Cant.</th><th className="num">Precio</th><th className="num">Subtotal</th></tr></thead>
              <tbody>
                {pedido.detalle.map((d) => (
                  <tr key={d.producto_id}><td>{d.producto}</td><td className="num">{d.cantidad}</td><td className="num">{pesos(d.precio_unitario)}</td><td className="num">{pesos(d.subtotal)}</td></tr>
                ))}
              </tbody>
              <tfoot><tr><td colSpan={3}>Total</td><td className="num">{pesos(pedido.total)}</td></tr></tfoot>
            </table>
          </section>

          <section className="panel">
            <h2>Historial</h2>
            <ul className="linea-tiempo">
              {pedido.historial.map((h, i) => (
                <li key={i}>
                  <span className={`punto ${ESTADOS[h.estado_nuevo]?.clase}`} />
                  <div>
                    <strong>{h.estado_anterior ? `${ESTADOS[h.estado_anterior].texto} → ${ESTADOS[h.estado_nuevo].texto}` : 'Pedido creado'}</strong>
                    <small>{fechaHora(h.fecha)}{h.usuario ? ` · ${h.usuario}` : ''}</small>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="columna">
          <section className="panel">
            <h2>Entrega</h2>
            <dl className="datos">
              <div><dt>Fecha</dt><dd>{fechaCorta(pedido.fecha_entrega)}</dd></div>
              {esPersonal && <div><dt>Cliente</dt><dd>{pedido.cliente_nombre}</dd></div>}
              <div><dt>Canal</dt><dd>{CANALES[pedido.canal]}</dd></div>
              {esPersonal && <div><dt>Registrado por</dt><dd>{pedido.creado_por_nombre}</dd></div>}
              <div><dt>Notas</dt><dd>{pedido.notas || '—'}</dd></div>
            </dl>
          </section>

          <section className="panel">
            <h2>Pagos</h2>
            <div className="saldo">
              <div><small>Pagado</small><strong>{pesos(pedido.pagado)}</strong></div>
              <div><small>Saldo</small><strong className={pedido.saldo > 0 ? 'texto-alerta' : 'texto-ok'}>{pesos(pedido.saldo)}</strong></div>
            </div>
            <div className="barra-progreso" role="progressbar" aria-valuenow={porcentaje} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${porcentaje}%` }} /></div>
            {pedido.pagos.length > 0 ? (
              <ul className="lista-pagos">
                {pedido.pagos.map((p) => (
                  <li key={p.id}><div><strong>{pesos(p.monto)}</strong><small>{fechaCorta(p.fecha)} · {MEDIOS[p.medio]}{p.registrado_por ? ` · ${p.registrado_por}` : ''}</small></div></li>
                ))}
              </ul>
            ) : <p className="nota">Aún no hay abonos registrados.</p>}
            {esPersonal && pedido.estado !== 'cancelado' && pedido.saldo > 0 && <FormPago pedido={pedido} onListo={cargar} />}
          </section>
        </div>
      </div>

      {confirmarCancelar && (
        <Modal titulo="¿Cancelar este pedido?" onCerrar={() => setConfirmarCancelar(false)}>
          <p>El pedido #{pedido.id} quedará cancelado y ya no podrá cambiar de estado. No se sumará en el reporte de ventas.</p>
          <div className="modal-acciones">
            <button className="btn btn-fantasma" onClick={() => setConfirmarCancelar(false)}>Volver</button>
            <button className="btn btn-peligro" disabled={ocupado} onClick={() => cambiarEstado('cancelado')}>Sí, cancelar</button>
          </div>
        </Modal>
      )}
    </>
  );
}

function VolverLink() {
  return <Link to="/pedidos" className="volver"><Icono nombre="flecha" size={18} />Pedidos</Link>;
}

function FormPago({ pedido, onListo }) {
  const avisar = useAvisos();
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState(hoyISO());
  const [medio, setMedio] = useState('transferencia');
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    const valor = Number(monto);
    if (!Number.isInteger(valor) || valor <= 0) return setError('Ingresa un monto entero mayor que 0');
    if (valor > pedido.saldo) return setError(`El abono no puede superar el saldo (${pesos(pedido.saldo)})`);
    setEnviando(true);
    try {
      const r = await api.registrarPago(pedido.id, { monto: valor, fecha, medio });
      avisar(r.pagado_completo ? 'Pedido pagado completo' : 'Abono registrado');
      setMonto('');
      onListo();
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="form-pago" onSubmit={enviar} noValidate>
      <h3>Registrar abono</h3>
      <ErrorCaja error={error} />
      <div className="fila-campos">
        <label className="campo"><span>Monto</span><input inputMode="numeric" value={monto} onChange={(e) => setMonto(e.target.value.replace(/\D/g, ''))} placeholder={String(pedido.saldo)} /></label>
        <label className="campo"><span>Fecha</span><input type="date" max={hoyISO()} value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
      </div>
      <div className="segmentado">
        {Object.entries(MEDIOS).map(([k, v]) => <button type="button" key={k} className={medio === k ? 'activo' : ''} onClick={() => setMedio(k)}>{v}</button>)}
      </div>
      <div className="fila-botones">
        <button type="button" className="btn btn-fantasma btn-sm" onClick={() => setMonto(String(pedido.saldo))}>Pagar saldo completo</button>
        <button className="btn btn-primario btn-sm" disabled={enviando}>{enviando ? 'Guardando…' : 'Registrar'}</button>
      </div>
    </form>
  );
}
