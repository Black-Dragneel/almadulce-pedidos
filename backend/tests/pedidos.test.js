const { request, app, tokenDe, fechaEn } = require('./helpers');
const db = require('../src/config/db');

let admin; let ayudante; let camila; let javiera; let ids;
beforeAll(async () => {
  [admin, ayudante, camila, javiera] = await Promise.all(['admin', 'ayudante', 'camila', 'javiera'].map(tokenDe));
  const { rows } = await db.query("SELECT id, nombre FROM productos WHERE nombre IN ('Torta tres leches', 'Alfajores (docena)')");
  const u = await db.query("SELECT id, correo FROM usuarios WHERE correo IN ('camila@correo.cl', 'javiera@correo.cl')");
  ids = {
    torta: rows.find((r) => r.nombre === 'Torta tres leches').id,
    alfajores: rows.find((r) => r.nombre === 'Alfajores (docena)').id,
    camila: u.rows.find((r) => r.correo === 'camila@correo.cl').id,
    javiera: u.rows.find((r) => r.correo === 'javiera@correo.cl').id,
  };
});
afterAll(() => db.end());

const auth = (t) => ({ Authorization: `Bearer ${t}` });

describe('HU05 - Pedido de la cliente', () => {
  test('CP16: el total se calcula con los precios de la base, no con lo que envía el navegador', async () => {
    const res = await request(app).post('/api/pedidos').set(auth(camila)).send({
      fecha_entrega: fechaEn(2),
      items: [{ producto_id: ids.torta, cantidad: 1, precio_unitario: 1 }, { producto_id: ids.alfajores, cantidad: 2 }],
    });
    expect(res.status).toBe(201);
    expect(res.body.estado).toBe('pendiente');
    expect(res.body.canal).toBe('web');
    expect(res.body.total).toBe(28000 + 2 * 9000);
    expect(res.body.historial[0].estado_nuevo).toBe('pendiente');
  });

  test('CP04: fecha pasada, cantidad 0 o decimal, producto inexistente o pedido vacío se rechazan', async () => {
    const casos = [
      { fecha_entrega: fechaEn(-1), items: [{ producto_id: ids.torta, cantidad: 1 }] },
      { fecha_entrega: fechaEn(1), items: [{ producto_id: ids.torta, cantidad: 0 }] },
      { fecha_entrega: fechaEn(1), items: [{ producto_id: ids.torta, cantidad: 1.5 }] },
      { fecha_entrega: fechaEn(1), items: [{ producto_id: 99999, cantidad: 1 }] },
      { fecha_entrega: fechaEn(1), items: [] },
      { fecha_entrega: '2026-02-30', items: [{ producto_id: ids.torta, cantidad: 1 }] },
    ];
    for (const caso of casos) {
      const res = await request(app).post('/api/pedidos').set(auth(camila)).send(caso);
      expect(res.status).toBe(400);
      expect(res.body.error).toEqual(expect.any(String));
    }
  });

  test('CP05: una cliente ve solo sus pedidos y recibe 403 al pedir el de otra', async () => {
    const propios = await request(app).get('/api/pedidos').set(auth(camila));
    expect(propios.body.every((p) => p.cliente_id === ids.camila)).toBe(true);

    const deJaviera = (await request(app).get('/api/pedidos').set(auth(javiera))).body[0];
    const res = await request(app).get(`/api/pedidos/${deJaviera.id}`).set(auth(camila));
    expect(res.status).toBe(403);
  });

  test('Una cliente no puede crear un pedido a nombre de otra (403)', async () => {
    const res = await request(app).post('/api/pedidos').set(auth(camila)).send({
      cliente_id: ids.javiera, fecha_entrega: fechaEn(2), items: [{ producto_id: ids.torta, cantidad: 1 }],
    });
    expect(res.status).toBe(403);
  });
});

describe('HU06 - Pedido registrado por la ayudante', () => {
  test('CP17: guarda canal y quién lo registró; sin cliente se rechaza', async () => {
    const res = await request(app).post('/api/pedidos').set(auth(ayudante)).send({
      cliente_id: ids.javiera, canal: 'instagram', fecha_entrega: fechaEn(4), items: [{ producto_id: ids.alfajores, cantidad: 3 }],
    });
    expect(res.status).toBe(201);
    expect(res.body.canal).toBe('instagram');
    expect(res.body.cliente_id).toBe(ids.javiera);
    expect(res.body.creado_por_nombre).toBe('Paula Soto');

    // La administradora lo ve de inmediato
    const lista = await request(app).get('/api/pedidos').set(auth(admin));
    expect(lista.body.some((p) => p.id === res.body.id)).toBe(true);

    const sinCliente = await request(app).post('/api/pedidos').set(auth(ayudante)).send({
      canal: 'whatsapp', fecha_entrega: fechaEn(4), items: [{ producto_id: ids.alfajores, cantidad: 1 }],
    });
    expect(sinCliente.status).toBe(400);
  });
});

describe('HU07 - Cambio de estado', () => {
  let pedidoId;
  beforeAll(async () => {
    const res = await request(app).post('/api/pedidos').set(auth(ayudante)).send({
      cliente_id: ids.camila, canal: 'whatsapp', fecha_entrega: fechaEn(3), items: [{ producto_id: ids.torta, cantidad: 1 }],
    });
    pedidoId = res.body.id;
  });

  test('CP18: pasa a En preparación y queda registrado quién y cuándo', async () => {
    const res = await request(app).patch(`/api/pedidos/${pedidoId}/estado`).set(auth(ayudante)).send({ estado: 'en_preparacion' });
    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('en_preparacion');
    const ultimo = res.body.historial.at(-1);
    expect(ultimo).toMatchObject({ estado_anterior: 'pendiente', estado_nuevo: 'en_preparacion', usuario: 'Paula Soto' });
  });

  test('CP18: una cliente no puede cambiar estados (403) y un estado inexistente da 400', async () => {
    expect((await request(app).patch(`/api/pedidos/${pedidoId}/estado`).set(auth(camila)).send({ estado: 'entregado' })).status).toBe(403);
    expect((await request(app).patch(`/api/pedidos/${pedidoId}/estado`).set(auth(ayudante)).send({ estado: 'listo' })).status).toBe(400);
  });

  test('CP06: un pedido Entregado no puede volver a Pendiente (409)', async () => {
    await request(app).patch(`/api/pedidos/${pedidoId}/estado`).set(auth(admin)).send({ estado: 'entregado' }).expect(200);
    const res = await request(app).patch(`/api/pedidos/${pedidoId}/estado`).set(auth(admin)).send({ estado: 'pendiente' });
    expect(res.status).toBe(409);
  });
});
