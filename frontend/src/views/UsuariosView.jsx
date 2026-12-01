import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import { ROLES, fechaCorta, fechaChile } from '../services/formato';
import { useSesion } from '../context/Sesion';
import { useAvisos } from '../context/Avisos';
import { Cargando, Encabezado, ErrorCaja, Modal } from '../components/Comunes';
import Icono from '../components/Icono';

export default function UsuariosView() {
  const { usuario: yo } = useSesion();
  const avisar = useAvisos();
  const [usuarios, setUsuarios] = useState(null);
  const [rol, setRol] = useState('');
  const [error, setError] = useState(null);
  const [creando, setCreando] = useState(false);

  const cargar = useCallback(() => api.usuarios(rol || undefined).then(setUsuarios).catch((e) => setError(e.message)), [rol]);
  useEffect(() => { cargar(); }, [cargar]);

  async function alternar(u) {
    try {
      await api.activarUsuario(u.id, !u.activo);
      avisar(u.activo ? `${u.nombre} ya no puede iniciar sesión` : `${u.nombre} puede iniciar sesión`);
      cargar();
    } catch (e) {
      avisar(e.message, 'error');
    }
  }

  return (
    <>
      <Encabezado titulo="Usuarios" subtitulo="Da acceso a tu ayudante y a tus clientes sin compartir tu cuenta.">
        <button className="btn btn-primario" onClick={() => setCreando(true)}><Icono nombre="mas" size={18} />Nuevo usuario</button>
      </Encabezado>
      <div className="filtros">
        <div className="chips">
          <button className={`chip ${rol === '' ? 'activo' : ''}`} onClick={() => setRol('')}>Todos</button>
          {Object.entries(ROLES).map(([k, v]) => <button key={k} className={`chip ${rol === k ? 'activo' : ''}`} onClick={() => setRol(k)}>{v}</button>)}
        </div>
      </div>
      <ErrorCaja error={error} />
      {!usuarios && !error && <Cargando />}
      {usuarios && (
        <div className="panel sin-relleno">
          <table className="tabla">
            <thead><tr><th>Nombre</th><th>Rol</th><th>Teléfono</th><th>Desde</th><th>Estado</th><th aria-label="Acciones" /></tr></thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id} className={u.activo ? '' : 'inactivo'}>
                  <td><div className="celda-usuario"><span className="avatar">{u.nombre.charAt(0)}</span><div><strong>{u.nombre}</strong><small>{u.correo || 'Sin correo (cliente de mensajería)'}</small></div></div></td>
                  <td><span className={`badge rol-${u.rol}`}>{ROLES[u.rol]}</span></td>
                  <td>{u.telefono || '—'}</td>
                  <td>{fechaCorta(fechaChile(u.creado_en))}</td>
                  <td><span className={`badge ${u.activo ? 'entregado' : 'cancelado'}`}>{u.activo ? 'Activo' : 'Desactivado'}</span></td>
                  <td className="acciones-fila">
                    {u.id !== yo.id && <button className="btn btn-fantasma btn-sm" onClick={() => alternar(u)}>{u.activo ? 'Desactivar' : 'Activar'}</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {creando && <FormUsuario onCerrar={() => setCreando(false)} onGuardado={() => { setCreando(false); cargar(); }} />}
    </>
  );
}

function FormUsuario({ onCerrar, onGuardado }) {
  const avisar = useAvisos();
  const [datos, setDatos] = useState({ nombre: '', correo: '', telefono: '', clave: '', rol: 'cliente' });
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const set = (k) => (e) => setDatos((d) => ({ ...d, [k]: e.target.value }));

  async function guardar(e) {
    e.preventDefault();
    setError(null);
    if (datos.clave.length < 8) return setError('La clave debe tener al menos 8 caracteres');
    setGuardando(true);
    try {
      await api.crearUsuario({ ...datos, telefono: datos.telefono || undefined });
      avisar('Usuario creado');
      onGuardado();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal titulo="Nuevo usuario" onCerrar={onCerrar}>
      <form className="form" onSubmit={guardar} noValidate>
        <ErrorCaja error={error} />
        <div className="campo">
          <span>Rol</span>
          <div className="segmentado">
            {Object.entries(ROLES).map(([k, v]) => <button type="button" key={k} className={datos.rol === k ? 'activo' : ''} onClick={() => setDatos((d) => ({ ...d, rol: k }))}>{v}</button>)}
          </div>
        </div>
        <label className="campo"><span>Nombre</span><input value={datos.nombre} onChange={set('nombre')} maxLength={80} required /></label>
        <label className="campo"><span>Correo</span><input type="email" value={datos.correo} onChange={set('correo')} maxLength={120} required /></label>
        <label className="campo"><span>Teléfono <small>(opcional)</small></span><input value={datos.telefono} onChange={set('telefono')} placeholder="+569…" maxLength={15} /></label>
        <label className="campo"><span>Clave inicial</span><input type="password" autoComplete="new-password" value={datos.clave} onChange={set('clave')} minLength={8} maxLength={72} required /><small className="ayuda">Mínimo 8 caracteres.</small></label>
        <div className="modal-acciones">
          <button type="button" className="btn btn-fantasma" onClick={onCerrar}>Cancelar</button>
          <button className="btn btn-primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Crear usuario'}</button>
        </div>
      </form>
    </Modal>
  );
}
