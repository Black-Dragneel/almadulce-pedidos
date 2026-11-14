import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, guardarSesion, leerSesion, onSesionVencida } from '../services/api';

const SesionContext = createContext(null);

export function SesionProvider({ children }) {
  const [sesion, setSesion] = useState(leerSesion);
  const [aviso, setAviso] = useState(null);

  const salir = useCallback((mensaje) => {
    guardarSesion(null);
    setSesion(null);
    if (mensaje) setAviso(mensaje);
  }, []);

  useEffect(() => {
    onSesionVencida(() => salir('Tu sesión venció. Inicia sesión de nuevo.'));
  }, [salir]);

  const entrar = useCallback(async (correo, clave) => {
    const datos = await api.login(correo, clave);
    guardarSesion(datos);
    setSesion(datos);
    setAviso(null);
    return datos.usuario;
  }, []);

  const registrar = useCallback(async (datos) => {
    const respuesta = await api.registro(datos);
    guardarSesion(respuesta);
    setSesion(respuesta);
    setAviso(null);
    return respuesta.usuario;
  }, []);

  const valor = useMemo(() => ({ usuario: sesion?.usuario || null, entrar, registrar, salir, aviso }), [sesion, entrar, registrar, salir, aviso]);
  return <SesionContext.Provider value={valor}>{children}</SesionContext.Provider>;
}

export const useSesion = () => useContext(SesionContext);
