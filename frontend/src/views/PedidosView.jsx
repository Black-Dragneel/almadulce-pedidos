import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { CANALES, ESTADOS, cuandoEs, hoyISO, pesos } from '../services/formato';
import { useSesion } from '../context/Sesion';
import { Cargando, Encabezado, ErrorCaja, EstadoBadge, PagoBadge, Vacio } from '../components/Comunes';
import Icono from '../components/Icono';

export default function PedidosView() {
  const { usuario } = useSesion();
  const esPersonal = usuario.rol !== 'cliente';
  const [pedidos, setPedidos] = useState(null);
  const [error, setError] = useState(null);
  const [estado, setEstado] = useState('');
  const [soloProximos, setSoloProximos] = useState(esPersonal);

  useEffect(() => {
    setPedidos(null);
    api.pedidos({ estado, desde: soloProximos ? hoyISO() : undefined })
      .then((lista) => setPedidos(esPersonal ? lista : [...lista].reverse()))
      .catch((e) => setError(e.message));
  }, [estado, soloProximos, esPersonal]);

  const resumen = useMemo(() => {
    if (!pedidos) return null;
    const hoy = hoyISO();
    const activos = pedidos.filter((p) => p.estado !== 'cancelado');
    return {
      hoy: activos.filter((p) => p.fecha_entrega === hoy && p.estado !== 'entregado').length,
      pendientes: activos.filter((p) => p.estado === 'pendiente').length,
      porCobrar: activos.reduce((s, p) => s + Math.max(0, p.saldo), 0),
    };
  }, [pedidos]);

  return (
    <>
      <Encabezado titulo={esPersonal ? 'Pedidos' : 'Mis pedidos'} subtitulo={esPersonal ? 'Todos los pedidos, ordenados por fecha de entrega.' : 'Revisa el estado de tus encargos.'}>
        <Link to={esPersonal ? '/pedidos/nuevo' : '/catalogo'} className="btn btn-primario"><Icono nombre="mas" size={18} />Nuevo pedido</Link>
      </Encabezado>

      {esPersonal && resumen && (
        <div className="kpis">
          <div className="kpi"><span className="kpi-icono rosa"><Icono nombre="reloj" /></span><div><small>Para entregar hoy</small><strong>{resumen.hoy}</strong></div></div>
          <div className="kpi"><span className="kpi-icono ambar"><Icono nombre="lista" /></span><div><small>Pendientes</small><strong>{resumen.pendientes}</strong></div></div>
          <div className="kpi"><span className="kpi-icono verde"><Icono nombre="dinero" /></span><div><small>Por cobrar</small><strong>{pesos(resumen.porCobrar)}</strong></div></div>
        </div>
      )}

      <div className="filtros">
        <div className="chips" role="tablist" aria-label="Filtrar por estado">
          <button className={`chip ${estado === '' ? 'activo' : ''}`} onClick={() => setEstado('')}>Todos</button>
          {Object.entries(ESTADOS).map(([k, v]) => (
            <button key={k} className={`chip ${estado === k ? 'activo' : ''}`} onClick={() => setEstado(k)}>{v.texto}</button>
          ))}
        </div>
        <label className="interruptor">
          <input type="checkbox" checked={soloProximos} onChange={(e) => setSoloProximos(e.target.checked)} />
          <span>Solo desde hoy</span>
        </label>
      </div>

      <ErrorCaja error={error} />
      {!pedidos && !error && <Cargando />}
      {pedidos && pedidos.length === 0 && (
        <Vacio icono="lista" titulo="No hay pedidos para mostrar">
          {esPersonal ? 'Cambia los filtros o registra un pedido nuevo.' : 'Cuando hagas un pedido desde el catálogo, aparecerá aquí.'}
        </Vacio>
      )}

      <div className="lista-pedidos">
        {pedidos?.map((p) => (
          <Link key={p.id} to={`/pedidos/${p.id}`} className={`fila-pedido ${p.estado}`}>
            <div className="fila-fecha">
              <strong>{cuandoEs(p.fecha_entrega)}</strong>
              <small>Pedido #{p.id}</small>
            </div>
            <div className="fila-principal">
              <strong>{esPersonal ? p.cliente_nombre : `Pedido #${p.id}`}</strong>
              <small>{esPersonal ? `${CANALES[p.canal]}${p.notas ? ` · ${p.notas}` : ''}` : p.notas || 'Sin notas'}</small>
            </div>
            <div className="fila-badges"><EstadoBadge estado={p.estado} /><PagoBadge pedido={p} /></div>
            <div className="fila-monto">
              <strong>{pesos(p.total)}</strong>
              {p.estado !== 'cancelado' && p.saldo > 0 && <small>Saldo {pesos(p.saldo)}</small>}
            </div>
            <Icono nombre="derecha" size={18} className="fila-flecha" />
          </Link>
        ))}
      </div>
    </>
  );
}
