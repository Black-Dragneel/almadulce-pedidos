import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useSesion } from '../context/Sesion';
import { ErrorCaja } from '../components/Comunes';
import Icono from '../components/Icono';

// Registro público: crea siempre una cuenta de cliente (el servidor fija el rol).
export default function RegistroView() {
  const { usuario, registrar } = useSesion();
  const navegar = useNavigate();
  const [datos, setDatos] = useState({ nombre: '', correo: '', telefono: '', clave: '', clave2: '' });
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const set = (k) => (e) => setDatos((d) => ({ ...d, [k]: e.target.value }));

  if (usuario) return <Navigate to="/" replace />;

  async function enviar(e) {
    e.preventDefault();
    setError(null);
    if (datos.nombre.trim().length < 2) return setError('Escribe tu nombre');
    if (datos.clave.length < 8) return setError('La clave debe tener al menos 8 caracteres');
    if (datos.clave !== datos.clave2) return setError('Las claves no coinciden');
    setEnviando(true);
    try {
      await registrar({ nombre: datos.nombre.trim(), correo: datos.correo.trim(), telefono: datos.telefono.trim() || undefined, clave: datos.clave });
      navegar('/catalogo', { replace: true });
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
          <h1>Crea tu cuenta</h1>
          <p className="sub">Haz tus pedidos y revisa su estado cuando quieras.</p>
        </div>
        <form onSubmit={enviar} className="form" noValidate>
          <ErrorCaja error={error} />
          <label className="campo"><span>Nombre</span><input autoComplete="name" value={datos.nombre} onChange={set('nombre')} maxLength={80} required autoFocus /></label>
          <label className="campo"><span>Correo</span><input type="email" autoComplete="email" value={datos.correo} onChange={set('correo')} maxLength={120} required /></label>
          <label className="campo"><span>Teléfono <small>(opcional)</small></span><input type="tel" autoComplete="tel" value={datos.telefono} onChange={set('telefono')} placeholder="+569…" maxLength={15} /></label>
          <label className="campo"><span>Clave</span><input type="password" autoComplete="new-password" value={datos.clave} onChange={set('clave')} maxLength={72} required /><small className="ayuda">Mínimo 8 caracteres.</small></label>
          <label className="campo"><span>Repite la clave</span><input type="password" autoComplete="new-password" value={datos.clave2} onChange={set('clave2')} maxLength={72} required /></label>
          <button className="btn btn-primario btn-bloque" disabled={enviando}>{enviando ? 'Creando cuenta…' : 'Crear cuenta'}</button>
          <p className="login-pie">¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link></p>
        </form>
      </div>
    </div>
  );
}
