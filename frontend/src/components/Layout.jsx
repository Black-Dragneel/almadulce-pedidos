import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useSesion } from '../context/Sesion';
import { ROLES } from '../services/formato';
import Icono from './Icono';

// Menú según el rol. El servidor igual valida cada permiso: esto solo ordena la interfaz.
const MENU = {
  administradora: [
    { a: '/pedidos', texto: 'Pedidos', icono: 'lista' },
    { a: '/calendario', texto: 'Calendario', icono: 'calendario' },
    { a: '/reporte', texto: 'Ventas', icono: 'grafico' },
    { a: '/productos', texto: 'Productos', icono: 'caja' },
    { a: '/usuarios', texto: 'Usuarios', icono: 'usuarios' },
  ],
  ayudante: [
    { a: '/pedidos', texto: 'Pedidos', icono: 'lista' },
    { a: '/catalogo', texto: 'Catálogo', icono: 'torta' },
  ],
  cliente: [
    { a: '/catalogo', texto: 'Catálogo', icono: 'torta' },
    { a: '/pedidos', texto: 'Mis pedidos', icono: 'lista' },
  ],
};

export default function Layout() {
  const { usuario, salir } = useSesion();
  const navegar = useNavigate();
  const menu = usuario ? MENU[usuario.rol] : [];

  return (
    <div className="app">
      <header className="barra">
        <div className="barra-interior">
          <NavLink to="/" className="marca" aria-label="Alma Dulce, inicio">
            <span className="marca-logo"><Icono nombre="torta" size={20} /></span>
            <span className="marca-texto">Alma Dulce</span>
          </NavLink>
          {usuario && (
            <nav className="menu" aria-label="Menú principal">
              {menu.map((m) => (
                <NavLink key={m.a} to={m.a} className="menu-item">
                  <Icono nombre={m.icono} size={18} /><span>{m.texto}</span>
                </NavLink>
              ))}
            </nav>
          )}
          <div className="barra-usuario">
            {usuario ? (
              <>
                <div className="usuario-chip">
                  <span className="avatar">{usuario.nombre.charAt(0)}</span>
                  <span className="usuario-datos"><strong>{usuario.nombre.split(' ')[0]}</strong><small>{ROLES[usuario.rol]}</small></span>
                </div>
                <button className="btn-icono" onClick={() => { salir(); navegar('/catalogo'); }} aria-label="Cerrar sesión" title="Cerrar sesión">
                  <Icono nombre="salir" />
                </button>
              </>
            ) : (
              <NavLink to="/login" className="btn btn-primario btn-sm">Iniciar sesión</NavLink>
            )}
          </div>
        </div>
      </header>
      <main className="contenido">
        <Outlet />
      </main>
    </div>
  );
}
