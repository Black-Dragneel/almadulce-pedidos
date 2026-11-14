import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { ESTADOS, fechaLarga, hoyISO, pesos, sumarDias } from '../services/formato';
import { Cargando, Encabezado, ErrorCaja, EstadoBadge } from '../components/Comunes';
import Icono from '../components/Icono';

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

// Lunes de la semana de una fecha AAAA-MM-DD.
function lunesDe(iso) {
  const dia = new Date(`${iso}T12:00:00Z`).getUTCDay(); // 0 = domingo
  return sumarDias(iso, dia === 0 ? -6 : 1 - dia);
}

export default function CalendarioView() {
  const hoy = hoyISO();
  const [vista, setVista] = useState('mes');
  const [ancla, setAncla] = useState(hoy);         // fecha de referencia del período visible
  const [elegido, setElegido] = useState(hoy);     // día seleccionado
  const [pedidos, setPedidos] = useState(null);
  const [error, setError] = useState(null);

  const { dias, desde, hasta, titulo } = useMemo(() => {
    if (vista === 'semana') {
      const ini = lunesDe(ancla);
      const lista = Array.from({ length: 7 }, (_, i) => sumarDias(ini, i));
      return { dias: lista, desde: lista[0], hasta: lista[6], titulo: `Semana del ${fechaLarga(lista[0])} al ${fechaLarga(lista[6])}` };
    }
    const primero = `${ancla.slice(0, 7)}-01`;
    const ini = lunesDe(primero);
    const lista = Array.from({ length: 42 }, (_, i) => sumarDias(ini, i));
    const nombreMes = new Date(`${primero}T12:00:00Z`).toLocaleDateString('es-CL', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    return { dias: lista, desde: lista[0], hasta: lista[41], titulo: nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1) };
  }, [vista, ancla]);

  useEffect(() => {
    setPedidos(null);
    api.calendario(desde, hasta).then(setPedidos).catch((e) => setError(e.message));
  }, [desde, hasta]);

  const porDia = useMemo(() => {
    const mapa = {};
    (pedidos || []).forEach((p) => { (mapa[p.fecha_entrega] ||= []).push(p); });
    return mapa;
  }, [pedidos]);

  function mover(delta) {
    if (vista === 'semana') setAncla(sumarDias(ancla, delta * 7));
    else {
      const d = new Date(`${ancla.slice(0, 7)}-15T12:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() + delta);
      setAncla(d.toISOString().slice(0, 10));
    }
  }

  const delDia = porDia[elegido] || [];
  const mesActual = ancla.slice(0, 7);

  return (
    <>
      <Encabezado titulo="Calendario de entregas" subtitulo="Organiza la producción según la fecha de entrega. No incluye pedidos cancelados." />
      <div className="cal-barra">
        <div className="cal-nav">
          <button className="btn-icono" onClick={() => mover(-1)} aria-label="Anterior"><Icono nombre="flecha" /></button>
          <h2>{titulo}</h2>
          <button className="btn-icono" onClick={() => mover(1)} aria-label="Siguiente"><Icono nombre="derecha" /></button>
          <button className="btn btn-fantasma btn-sm" onClick={() => { setAncla(hoy); setElegido(hoy); }}>Hoy</button>
        </div>
        <div className="segmentado">
          <button className={vista === 'semana' ? 'activo' : ''} onClick={() => setVista('semana')}>Semana</button>
          <button className={vista === 'mes' ? 'activo' : ''} onClick={() => setVista('mes')}>Mes</button>
        </div>
      </div>
      <ErrorCaja error={error} />

      <div className="cal-layout">
        <div className={`calendario ${vista}`}>
          {DIAS.map((d) => <div key={d} className="cal-dia-nombre">{d}</div>)}
          {dias.map((d) => {
            const lista = porDia[d] || [];
            const clases = ['cal-celda', d === hoy && 'hoy', d === elegido && 'elegido', vista === 'mes' && d.slice(0, 7) !== mesActual && 'fuera'].filter(Boolean).join(' ');
            const max = vista === 'semana' ? 6 : 2;
            return (
              <button key={d} className={clases} onClick={() => setElegido(d)} aria-label={`${fechaLarga(d)}: ${lista.length} pedidos`}>
                <span className="cal-numero">{Number(d.slice(8))}</span>
                <div className="cal-pedidos">
                  {lista.slice(0, max).map((p) => <span key={p.id} className={`cal-pill ${ESTADOS[p.estado].clase}`}>{p.cliente_nombre.split(' ')[0]}</span>)}
                  {lista.length > max && <span className="cal-mas">+{lista.length - max}</span>}
                </div>
              </button>
            );
          })}
        </div>

        <aside className="panel cal-detalle">
          <h2>{fechaLarga(elegido)}</h2>
          {!pedidos && !error && <Cargando />}
          {pedidos && delDia.length === 0 && <p className="nota">No hay entregas este día.</p>}
          <ul className="cal-lista">
            {delDia.map((p) => (
              <li key={p.id}>
                <Link to={`/pedidos/${p.id}`}>
                  <div className="cal-lista-top"><strong>{p.cliente_nombre}</strong><EstadoBadge estado={p.estado} /></div>
                  <small>{p.productos}</small>
                  <div className="cal-lista-pie"><span>Pedido #{p.id}</span><span>{pesos(p.total)}{p.saldo > 0 ? ` · saldo ${pesos(p.saldo)}` : ' · pagado'}</span></div>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </>
  );
}
