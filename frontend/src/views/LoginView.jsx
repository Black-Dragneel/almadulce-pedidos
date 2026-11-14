import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useSesion } from '../context/Sesion';
import { ErrorCaja } from '../components/Comunes';
import Icono from '../components/Icono';

export default function LoginView() {
  const { usuario, entrar, aviso } = useSesion();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState(aviso);
  const [enviando, setEnviando] = useState(false);

  if (usuario) return <Navigate to="/" replace />;

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      const u = await entrar(correo.trim(), clave);
      navegar(ubicacion.state?.desde || (u.rol === 'cliente' ? '/catalogo' : '/pedidos'), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="login">
      <div className="login-panel">
        <div className="login-marca">
          <span className="marca-logo grande"><Icono nombre="torta" size={28} /></span>
          <h1>Bienvenida a Alma Dulce</h1>
          <p className="sub">Ingresa para hacer o gestionar tus pedidos.</p>
        </div>
        <form onSubmit={enviar} className="form" noValidate>
          <ErrorCaja error={error} />
          <label className="campo">
            <span>Correo</span>
            <input type="email" autoComplete="email" value={correo} onChange={(e) => setCorreo(e.target.value)} required maxLength={120} autoFocus />
          </label>
          <label className="campo">
            <span>Clave</span>
            <input type="password" autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} required maxLength={72} />
          </label>
          <button className="btn btn-primario btn-bloque" disabled={enviando || !correo || !clave}>
            {enviando ? 'Ingresando…' : 'Ingresar'}
          </button>
          <p className="login-pie">¿Aún no tienes cuenta? <Link to="/registro">Crear cuenta</Link></p>
        </form>
      </div>
    </div>
  );
}
