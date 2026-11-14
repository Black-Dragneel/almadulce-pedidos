import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import { pesos } from '../services/formato';
import { useAvisos } from '../context/Avisos';
import { Cargando, Encabezado, ErrorCaja, FotoProducto, Modal } from '../components/Comunes';
import Icono from '../components/Icono';

const TIPOS = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024;

export default function ProductosView() {
  const avisar = useAvisos();
  const [productos, setProductos] = useState(null);
  const [error, setError] = useState(null);
  const [editando, setEditando] = useState(null); // null | {} (nuevo) | producto

  const cargar = useCallback(() => api.productosTodos().then(setProductos).catch((e) => setError(e.message)), []);
  useEffect(() => { cargar(); }, [cargar]);

  async function alternar(p) {
    try {
      await api.activarProducto(p.id, !p.activo);
      avisar(p.activo ? 'Producto desactivado: ya no aparece en el catálogo' : 'Producto activado');
      cargar();
    } catch (e) {
      avisar(e.message, 'error');
    }
  }

  return (
    <>
      <Encabezado titulo="Productos" subtitulo="Administra el catálogo: precios, fotos y disponibilidad.">
        <button className="btn btn-primario" onClick={() => setEditando({})}><Icono nombre="mas" size={18} />Nuevo producto</button>
      </Encabezado>
      <ErrorCaja error={error} />
      {!productos && !error && <Cargando />}
      {productos && (
        <div className="panel sin-relleno">
          <table className="tabla tabla-productos">
            <thead><tr><th>Producto</th><th className="num">Precio</th><th>Estado</th><th aria-label="Acciones" /></tr></thead>
            <tbody>
              {productos.map((p) => (
                <tr key={p.id} className={p.activo ? '' : 'inactivo'}>
                  <td><div className="celda-producto"><FotoProducto producto={p} className="mini" /><div><strong>{p.nombre}</strong><small>{p.descripcion}</small></div></div></td>
                  <td className="num">{pesos(p.precio)}</td>
                  <td><span className={`badge ${p.activo ? 'entregado' : 'cancelado'}`}>{p.activo ? 'Activo' : 'Inactivo'}</span></td>
                  <td className="acciones-fila">
                    <button className="btn btn-fantasma btn-sm" onClick={() => setEditando(p)}><Icono nombre="editar" size={16} />Editar</button>
                    <button className="btn btn-fantasma btn-sm" onClick={() => alternar(p)}>{p.activo ? 'Desactivar' : 'Activar'}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editando && <FormProducto producto={editando} onCerrar={() => setEditando(null)} onGuardado={() => { setEditando(null); cargar(); }} />}
    </>
  );
}

function FormProducto({ producto, onCerrar, onGuardado }) {
  const avisar = useAvisos();
  const esNuevo = !producto.id;
  const [nombre, setNombre] = useState(producto.nombre || '');
  const [descripcion, setDescripcion] = useState(producto.descripcion || '');
  const [precio, setPrecio] = useState(producto.precio ? String(producto.precio) : '');
  const [archivo, setArchivo] = useState(null);
  const [vistaPrevia, setVistaPrevia] = useState(producto.foto_url || null);
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);

  function elegirFoto(e) {
    const f = e.target.files?.[0];
    setError(null);
    if (!f) return;
    if (!TIPOS.includes(f.type)) return setError('Solo se aceptan fotos JPG, PNG o WebP');
    if (f.size > MAX_BYTES) return setError('La foto no puede superar 2 MB');
    setArchivo(f);
    setVistaPrevia(URL.createObjectURL(f));
  }

  async function guardar(e) {
    e.preventDefault();
    setError(null);
    const valor = Number(precio);
    if (nombre.trim().length < 2) return setError('El nombre debe tener al menos 2 caracteres');
    if (!Number.isInteger(valor) || valor <= 0) return setError('El precio debe ser un número entero mayor que 0');
    setGuardando(true);
    try {
      const foto_key = archivo ? await api.subirFoto(archivo) : undefined;
      const datos = { nombre: nombre.trim(), descripcion: descripcion.trim() || undefined, precio: valor, foto_key };
      if (esNuevo) await api.crearProducto(datos);
      else await api.actualizarProducto(producto.id, datos);
      avisar(esNuevo ? 'Producto creado' : 'Cambios guardados');
      onGuardado();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal titulo={esNuevo ? 'Nuevo producto' : 'Editar producto'} onCerrar={onCerrar}>
      <form className="form" onSubmit={guardar} noValidate>
        <ErrorCaja error={error} />
        <label className="subir-foto">
          {vistaPrevia ? <img src={vistaPrevia} alt="Vista previa" /> : <span><Icono nombre="foto" size={28} />Subir foto<small>JPG, PNG o WebP · máx. 2 MB</small></span>}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={elegirFoto} />
        </label>
        <label className="campo"><span>Nombre</span><input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} required /></label>
        <label className="campo"><span>Descripción <small>(opcional)</small></span><textarea rows={2} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={300} /></label>
        <label className="campo"><span>Precio (CLP)</span><input inputMode="numeric" value={precio} onChange={(e) => setPrecio(e.target.value.replace(/\D/g, ''))} required /></label>
        <div className="modal-acciones">
          <button type="button" className="btn btn-fantasma" onClick={onCerrar}>Cancelar</button>
          <button className="btn btn-primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  );
}
