const { request, app, tokenDe, fechaEn } = require('./helpers');
const db = require('../src/config/db');

let admin; let ayudante; let camila; let ids;
const auth = (t) => ({ Authorization: `Bearer ${t}` });

beforeAll(async () => {
  [admin, ayudante, camila] = await Promise.all(['admin', 'ayudante', 'camila'].map(tokenDe));
  const p = await db.query("SELECT id FROM productos WHERE nombre = 'Pie de limón'");
  const u = await db.query("SELECT id FROM usuarios WHERE correo = 'camila@correo.cl'");
  ids = { pie: p.rows[0].id, camila: u.rows[0].id };
});
afterAll(() => db.end());

describe('HU08 - Abonos y pagos', () => {
  let pedidoId;
  beforeAll(async () => {
    const res = await request(app).post('/api/pedidos').set(auth(ayudante)).send({
      cliente_id: ids.camila, canal: 'whatsapp', fecha_entrega: fechaEn(6), items: [{ producto_id: ids.pie, cantidad: 2 }],
    });
    pedidoId = res.body.id; // total 32.000
  });

  test('CP27: un abono muestra el saldo; uno mayor al saldo se rechaza', async () => {
    const abono = await request(app).post(`/api/pedidos/${pedidoId}/pagos`).set(auth(ayudante))
      .send({ monto: 12000, fecha: fechaEn(0), medio: 'transferencia' });
    expect(abono.status).toBe(201);
    expect(abono.body).toMatchObject({ saldo: 20000, pagado_completo: false });

    const excesivo = await request(app).post(`/api/pedidos/${pedidoId}/pagos`).set(auth(ayudante))
      .send({ monto: 25000, fecha: fechaEn(0) });
    expect(excesivo.status).toBe(409);
  });

  test('CP07: abonos que igualan el total dejan saldo 0 y el pedido Pagado', async () => {
    const res = await request(app).post(`/api/pedidos/${pedidoId}/pagos`).set(auth(admin)).send({ monto: 20000, fecha: fechaEn(0), medio: 'efectivo' });
    expect(res.body).toMatchObject({ saldo: 0, pagado_completo: true });
    const pedido = await request(app).get(`/api/pedidos/${pedidoId}`).set(auth(admin));
    expect(pedido.body.pagado_completo).toBe(true);
    expect(pedido.body.pagos).toHaveLength(2);
  });

  test('Una cliente no puede registrar pagos (403) y un pago con fecha futura se rechaza', async () => {
    expect((await request(app).post(`/api/pedidos/${pedidoId}/pagos`).set(auth(camila)).send({ monto: 1, fecha: fechaEn(0) })).status).toBe(403);
    expect((await request(app).post(`/api/pedidos/${pedidoId}/pagos`).set(auth(admin)).send({ monto: 1, fecha: fechaEn(3) })).status).toBe(400);
  });
});

describe('HU09 - Calendario y HU10 - Reporte', () => {
  test('CP26: el calendario muestra pedidos por fecha y no incluye cancelados', async () => {
    const res = await request(app).get(`/api/calendario?desde=${fechaEn(-10)}&hasta=${fechaEn(10)}`).set(auth(admin));
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body.every((p) => p.estado !== 'cancelado')).toBe(true);
    expect(res.body[0].productos).toEqual(expect.any(String));
  });

  test('La ayudante no ve el calendario ni el reporte (403)', async () => {
    expect((await request(app).get(`/api/calendario?desde=${fechaEn(0)}&hasta=${fechaEn(5)}`).set(auth(ayudante))).status).toBe(403);
    expect((await request(app).get(`/api/reportes/ventas?desde=${fechaEn(0)}&hasta=${fechaEn(5)}`).set(auth(ayudante))).status).toBe(403);
  });

  test('CP28 / CP09: el reporte da total vendido, cantidad y más vendidos, sin sumar cancelados', async () => {
    const desde = fechaEn(-30); const hasta = fechaEn(30);
    const res = await request(app).get(`/api/reportes/ventas?desde=${desde}&hasta=${hasta}`).set(auth(admin));
    expect(res.status).toBe(200);

    const { rows } = await db.query(
      "SELECT COALESCE(SUM(total),0)::int AS total, COUNT(*)::int AS n FROM v_pedidos_resumen WHERE fecha_entrega BETWEEN $1 AND $2 AND estado <> 'cancelado'",
      [desde, hasta],
    );
    const cancelados = await db.query("SELECT COUNT(*)::int AS n FROM pedidos WHERE estado = 'cancelado'");
    expect(cancelados.rows[0].n).toBeGreaterThan(0);
    expect(res.body.total_vendido).toBe(rows[0].total);
    expect(res.body.cantidad_pedidos).toBe(rows[0].n);
    expect(res.body.mas_vendidos.length).toBeGreaterThan(0);
  });

  test('Un rango con "desde" posterior a "hasta" se rechaza (400)', async () => {
    expect((await request(app).get(`/api/reportes/ventas?desde=${fechaEn(5)}&hasta=${fechaEn(0)}`).set(auth(admin))).status).toBe(400);
  });
});
