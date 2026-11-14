import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { hoyISO, pesos, sumarDias } from '../services/formato';
import { Cargando, Encabezado, ErrorCaja, Vacio } from '../components/Comunes';
import Icono from '../components/Icono';

function rangoMes(iso) {
  const ini = `${iso.slice(0, 7)}-01`;
  const d = new Date(`${ini}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return [ini, d.toISOString().slice(0, 10)];
}

export default function ReporteView() {
  const hoy = hoyISO();
  const [[desde, hasta], setRango] = useState(rangoMes(hoy));
  const [reporte, setReporte] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!desde || !hasta) return;
    setError(null);
    setReporte(null);
    api.reporteVentas(desde, hasta).then(setReporte).catch((e) => setError(e.message));
  }, [desde, hasta]);

  const atajos = [
    { texto: 'Este mes', rango: rangoMes(hoy) },
    { texto: 'Últimos 7 días', rango: [sumarDias(hoy, -6), hoy] },
    { texto: 'Últimos 30 días', rango: [sumarDias(hoy, -29), hoy] },
    { texto: 'Mes anterior', rango: rangoMes(sumarDias(`${hoy.slice(0, 7)}-01`, -1)) },
  ];
  const maxUnidades = Math.max(1, ...(reporte?.mas_vendidos || []).map((m) => m.unidades));

  return (
    <>
      <Encabezado titulo="Reporte de ventas" subtitulo="Por fecha de entrega. Los pedidos cancelados no se suman." />
      <div className="filtros">
        <div className="chips">
          {atajos.map((a) => (
            <button key={a.texto} className={`chip ${a.rango[0] === desde && a.rango[1] === hasta ? 'activo' : ''}`} onClick={() => setRango(a.rango)}>{a.texto}</button>
          ))}
        </div>
        <div className="rango">
          <input type="date" value={desde} max={hasta} onChange={(e) => setRango([e.target.value, hasta])} aria-label="Desde" />
          <span>a</span>
          <input type="date" value={hasta} min={desde} onChange={(e) => setRango([desde, e.target.value])} aria-label="Hasta" />
        </div>
      </div>
      <ErrorCaja error={error} />
      {!reporte && !error && <Cargando />}
      {reporte && (
        <>
          <div className="kpis cuatro">
            <div className="kpi"><span className="kpi-icono rosa"><Icono nombre="grafico" /></span><div><small>Total vendido</small><strong>{pesos(reporte.total_vendido)}</strong></div></div>
            <div className="kpi"><span className="kpi-icono ambar"><Icono nombre="lista" /></span><div><small>Pedidos</small><strong>{reporte.cantidad_pedidos}</strong></div></div>
            <div className="kpi"><span className="kpi-icono lila"><Icono nombre="bolsa" /></span><div><small>Ticket promedio</small><strong>{pesos(reporte.ticket_promedio)}</strong></div></div>
            <div className="kpi"><span className="kpi-icono verde"><Icono nombre="dinero" /></span><div><small>Cobrado / por cobrar</small><strong>{pesos(reporte.total_cobrado)}</strong><em>{pesos(reporte.por_cobrar)} pendiente</em></div></div>
          </div>
          <section className="panel">
            <h2>Productos más vendidos</h2>
            {reporte.mas_vendidos.length === 0 ? <Vacio icono="grafico" titulo="Sin ventas en este período" /> : (
              <ul className="ranking">
                {reporte.mas_vendidos.map((m, i) => (
                  <li key={m.producto_id}>
                    <span className="ranking-pos">{i + 1}</span>
                    <div className="ranking-cuerpo">
                      <div className="ranking-top"><strong>{m.producto}</strong><span>{m.unidades} u. · {pesos(m.monto)}</span></div>
                      <div className="barra-progreso"><span style={{ width: `${(m.unidades / maxUnidades) * 100}%` }} /></div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  );
}
