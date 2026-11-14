import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { CANALES, hoyISO, pesos } from '../services/formato';
import { useSesion } from '../context/Sesion';
import { useCarrito } from '../context/Carrito';
import { useAvisos } from '../context/Avisos';
import { Cargando, Encabezado, ErrorCaja, FotoProducto, Modal, Stepper, Vacio } from '../components/Comunes';
import Icono from '../components/Icono';

export default function NuevoPedidoView() {
  const { usuario } = useSesion();
  const esCliente = usuario.rol === 'cliente';
  const carrito = useCarrito();
  const avisar = useAvisos();
  const navegar = useNavigate();

  const [productos, setProductos] = useState(null);
  const [clientes, setClientes] = useState([]);
  const [cantidades, setCantidades] = useState({}); // solo para ayudante/administradora
  const [clienteId, setClienteId] = useState('');
  const [canal, setCanal] = useState('instagram');
  const [fecha, setFecha] = useState('');
  const [notas, setNotas] = useState('');
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [nuevoCliente, setNuevoCliente] = useState(false);

  useEffect(() => {
    if (esCliente) return;
    Promise.all([api.catalogo(), api.clientes()])
      .then(([p, c]) => { setProductos(p); setClientes(c); })
      .catch((e) => setError(e.message));
  }, [esCliente]);

  const items = useMemo(() => {
    if (esCliente) return carrito.lista.map((i) => ({ producto: i.producto, cantidad: i.cantidad }));
    return (productos || []).filter((p) => cantidades[p.id] > 0).map((p) => ({ producto: p, cantidad: cantidades[p.id] }));
  }, [esCliente, carrito.lista, productos, cantidades]);
  const total = items.reduce((s, i) => s + i.cantidad * i.producto.precio, 0);

  const cambiar = (p, delta) => {
    if (esCliente) return carrito.cambiar(p, delta);
    setCantidades((c) => ({ ...c, [p.id]: Math.max(0, Math.min(100, (c[p.id] || 0) + delta)) }));
  };

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    if (!items.length) return setError('Agrega al menos un producto');
    if (!fecha) return setError('Elige la fecha de entrega');
    if (!esCliente && !clienteId) return setError('Elige a qué cliente pertenece el pedido');
    setEnviando(true);
    try {
      const pedido = await api.crearPedido({
        fecha_entrega: fecha,
        notas: notas.trim() || undefined,
        items: items.map((i) => ({ producto_id: i.producto.id, cantidad: i.cantidad })),
        ...(esCliente ? {} : { cliente_id: Number(clienteId), canal }),
      });
      if (esCliente) carrito.vaciar();
      avisar(`Pedido #${pedido.id} registrado`);
      navegar(`/pedidos/${pedido.id}`, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  if (esCliente && carrito.cantidad === 0) {
    return (
      <Vacio icono="bolsa" titulo="Tu pedido está vacío">
        <Link to="/catalogo">Ve al catálogo</Link> y agrega los productos que quieres encargar.
      </Vacio>
    );
  }

  return (
    <>
      <Encabezado titulo="Nuevo pedido" subtitulo={esCliente ? 'Revisa tus productos y elige la fecha de entrega.' : 'Registra un pedido recibido por Instagram, WhatsApp u otro canal.'}>
        <Link to={esCliente ? '/catalogo' : '/pedidos'} className="btn btn-fantasma"><Icono nombre="flecha" size={18} />Volver</Link>
      </Encabezado>

      <form className="dos-columnas" onSubmit={enviar} noValidate>
        <section className="panel">
          <h2>Productos</h2>
          {!esCliente && !productos && !error && <Cargando />}
          <ul className="lista-items">
            {(esCliente ? carrito.lista.map((i) => i.producto) : productos || []).map((p) => {
              const cantidad = esCliente ? carrito.cantidadDe(p.id) : (cantidades[p.id] || 0);
              return (
                <li key={p.id} className={cantidad > 0 ? 'con-cantidad' : ''}>
                  <FotoProducto producto={p} className="mini" />
                  <div className="item-texto"><strong>{p.nombre}</strong><small>{pesos(p.precio)}</small></div>
                  <Stepper valor={cantidad} onMenos={() => cambiar(p, -1)} onMas={() => cambiar(p, 1)} />
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="panel resumen-pedido">
          <h2>Datos de entrega</h2>
          <ErrorCaja error={error} />
          {!esCliente && (
            <>
              <div className="campo">
                <span>Cliente</span>
                <div className="fila-cliente">
                  <select value={clienteId} onChange={(e) => setClienteId(e.target.value)} required aria-label="Cliente">
                    <option value="">Elige un cliente</option>
                    {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre} · {c.correo || c.telefono || 'sin contacto'}</option>)}
                  </select>
                  <button type="button" className="btn btn-suave btn-sm" onClick={() => setNuevoCliente(true)}><Icono nombre="mas" size={16} />Nuevo</button>
                </div>
              </div>
              <div className="campo">
                <span>Canal</span>
                <div className="segmentado">
                  {Object.entries(CANALES).map(([k, v]) => (
                    <button type="button" key={k} className={canal === k ? 'activo' : ''} onClick={() => setCanal(k)}>{v}</button>
                  ))}
                </div>
              </div>
            </>
          )}
          <label className="campo">
            <span>Fecha de entrega</span>
            <input type="date" min={hoyISO()} value={fecha} onChange={(e) => setFecha(e.target.value)} required />
          </label>
          <label className="campo">
            <span>Notas <small>(opcional)</small></span>
            <textarea rows={3} maxLength={300} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Ej.: escribir “Feliz cumpleaños Sofi”" />
          </label>

          <div className="resumen-lineas">
            {items.map((i) => (
              <div key={i.producto.id}><span>{i.cantidad} × {i.producto.nombre}</span><span>{pesos(i.cantidad * i.producto.precio)}</span></div>
            ))}
            <div className="resumen-total"><span>Total estimado</span><strong>{pesos(total)}</strong></div>
            <small className="nota">El total final se calcula con los precios vigentes al confirmar.</small>
          </div>
          <button className="btn btn-primario btn-bloque" disabled={enviando}>{enviando ? 'Guardando…' : 'Confirmar pedido'}</button>
        </aside>
      </form>
      {nuevoCliente && (
        <FormClienteRapido
          onCerrar={() => setNuevoCliente(false)}
          onCreado={(c) => { setClientes((lista) => [...lista, c].sort((a, b) => a.nombre.localeCompare(b.nombre))); setClienteId(String(c.id)); setNuevoCliente(false); avisar(`Cliente ${c.nombre} creado`); }}
        />
      )}
    </>
  );
}

// Cliente que escribió por WhatsApp o Instagram y aún no tiene cuenta.
function FormClienteRapido({ onCerrar, onCreado }) {
  const [datos, setDatos] = useState({ nombre: '', telefono: '', correo: '' });
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const set = (k) => (e) => setDatos((d) => ({ ...d, [k]: e.target.value }));

  async function guardar(e) {
    e.preventDefault();
    e.stopPropagation();
    setError(null);
    if (datos.nombre.trim().length < 2) return setError('Escribe el nombre del cliente');
    if (!datos.telefono.trim()) return setError('Escribe el teléfono del cliente');
    setGuardando(true);
    try {
      onCreado(await api.crearClienteRapido({ nombre: datos.nombre.trim(), telefono: datos.telefono.trim(), correo: datos.correo.trim() || undefined }));
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal titulo="Cliente nuevo" onCerrar={onCerrar}>
      <form className="form" onSubmit={guardar} noValidate>
        <p className="nota">Para clientes que escriben por WhatsApp o Instagram y aún no tienen cuenta.</p>
        <ErrorCaja error={error} />
        <label className="campo"><span>Nombre</span><input value={datos.nombre} onChange={set('nombre')} maxLength={80} autoFocus /></label>
        <label className="campo"><span>Teléfono</span><input type="tel" value={datos.telefono} onChange={set('telefono')} placeholder="+569…" maxLength={15} /></label>
        <label className="campo"><span>Correo <small>(opcional)</small></span><input type="email" value={datos.correo} onChange={set('correo')} maxLength={120} /></label>
        <div className="modal-acciones">
          <button type="button" className="btn btn-fantasma" onClick={onCerrar}>Cancelar</button>
          <button className="btn btn-primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Crear cliente'}</button>
        </div>
      </form>
    </Modal>
  );
}
