import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useSesion } from './context/Sesion';
import Layout from './components/Layout';
import LoginView from './views/LoginView';
import RegistroView from './views/RegistroView';
import CatalogoView from './views/CatalogoView';
import PedidosView from './views/PedidosView';
import NuevoPedidoView from './views/NuevoPedidoView';
import PedidoDetalleView from './views/PedidoDetalleView';
import ProductosView from './views/ProductosView';
import UsuariosView from './views/UsuariosView';
import CalendarioView from './views/CalendarioView';
import ReporteView from './views/ReporteView';
import { Vacio } from './components/Comunes';

// Protege las pantallas según el rol. Es una ayuda de navegación:
// la seguridad real está en el servidor (authenticate + requireRole).
function Protegida({ roles, children }) {
  const { usuario } = useSesion();
  const ubicacion = useLocation();
  if (!usuario) return <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />;
  if (roles && !roles.includes(usuario.rol)) return <Vacio icono="x" titulo="No tienes acceso a esta sección" />;
  return children;
}

function Inicio() {
  const { usuario } = useSesion();
  if (!usuario || usuario.rol === 'cliente') return <Navigate to="/catalogo" replace />;
  return <Navigate to="/pedidos" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="login" element={<LoginView />} />
        <Route path="registro" element={<RegistroView />} />
        <Route path="catalogo" element={<CatalogoView />} />
        <Route path="pedidos" element={<Protegida><PedidosView /></Protegida>} />
        <Route path="pedidos/nuevo" element={<Protegida><NuevoPedidoView /></Protegida>} />
        <Route path="pedidos/:id" element={<Protegida><PedidoDetalleView /></Protegida>} />
        <Route path="productos" element={<Protegida roles={['administradora']}><ProductosView /></Protegida>} />
        <Route path="usuarios" element={<Protegida roles={['administradora']}><UsuariosView /></Protegida>} />
        <Route path="calendario" element={<Protegida roles={['administradora']}><CalendarioView /></Protegida>} />
        <Route path="reporte" element={<Protegida roles={['administradora']}><ReporteView /></Protegida>} />
        <Route path="*" element={<Vacio icono="buscar" titulo="Página no encontrada" />} />
      </Route>
    </Routes>
  );
}
