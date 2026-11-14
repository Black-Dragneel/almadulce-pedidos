import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { pesos } from '../services/formato';
import { useSesion } from '../context/Sesion';
import { useCarrito } from '../context/Carrito';
import { Cargando, ErrorCaja, FotoProducto, Stepper, Vacio } from '../components/Comunes';
import Icono from '../components/Icono';

export default function CatalogoView() {
  const { usuario } = useSesion();
  const carrito = useCarrito();
  const navegar = useNavigate();
  const [productos, setProductos] = useState(null);
  const [error, setError] = useState(null);
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    api.catalogo().then(setProductos).catch((e) => setError(e.message));
  }, []);

  const esCliente = usuario?.rol === 'cliente';
  const visibles = (productos || []).filter((p) => p.nombre.toLowerCase().includes(busqueda.toLowerCase()));

  return (
    <>
      <section className="hero">
        <div>
          <span className="eyebrow">Repostería por encargo</span>
          <h1>Endulza tu próxima celebración</h1>
          <p>Elige tus productos, indica la fecha de entrega y sigue el estado de tu pedido sin escribir por mensaje.</p>
          {!usuario && (
            <div className="hero-acciones">
              <Link to="/registro" className="btn btn-primario">Crear cuenta para pedir</Link>
              <Link to="/login" className="btn btn-fantasma">Ya tengo cuenta</Link>
            </div>
          )}
        </div>
        <label className="buscador">
          <Icono nombre="buscar" size={18} />
          <input placeholder="Buscar producto" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} aria-label="Buscar producto" />
        </label>
      </section>

      <ErrorCaja error={error} />
      {!productos && !error && <Cargando />}
      {productos && visibles.length === 0 && <Vacio titulo="No encontramos productos">Prueba con otra búsqueda.</Vacio>}

      <div className="grilla-productos">
        {visibles.map((p) => (
          <article key={p.id} className="tarjeta-producto">
            <FotoProducto producto={p} />
            <div className="tarjeta-cuerpo">
              <h3>{p.nombre}</h3>
              {p.descripcion && <p className="descripcion">{p.descripcion}</p>}
              <div className="tarjeta-pie">
                <span className="precio">{pesos(p.precio)}</span>
                {esCliente && (carrito.cantidadDe(p.id) === 0
                  ? <button className="btn btn-suave btn-sm" onClick={() => carrito.cambiar(p, 1)}><Icono nombre="mas" size={16} />Agregar</button>
                  : <Stepper valor={carrito.cantidadDe(p.id)} onMenos={() => carrito.cambiar(p, -1)} onMas={() => carrito.cambiar(p, 1)} />)}
              </div>
            </div>
          </article>
        ))}
      </div>

      {esCliente && carrito.cantidad > 0 && (
        <div className="barra-carrito">
          <div><strong>{carrito.cantidad} {carrito.cantidad === 1 ? 'producto' : 'productos'}</strong><span>{pesos(carrito.total)}</span></div>
          <button className="btn btn-primario" onClick={() => navegar('/pedidos/nuevo')}>Continuar pedido<Icono nombre="derecha" size={18} /></button>
        </div>
      )}
    </>
  );
}
