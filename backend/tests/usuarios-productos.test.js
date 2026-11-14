const path = require('path');
const fs = require('fs');
const { request, app, tokenDe } = require('./helpers');
const db = require('../src/config/db');

let admin; let ayudante; let cliente;
beforeAll(async () => {
  [admin, ayudante, cliente] = await Promise.all([tokenDe('admin'), tokenDe('ayudante'), tokenDe('camila')]);
});
afterAll(() => db.end());

describe('HU02 - Usuarios', () => {
  test('CP11: la administradora crea un usuario con clave en hash; correo repetido da 409', async () => {
    const nuevo = { nombre: 'Clienta Nueva', correo: 'Nueva@Correo.cl', clave: 'ClaveSegura1', rol: 'cliente' };
    const res = await request(app).post('/api/usuarios').set('Authorization', `Bearer ${admin}`).send(nuevo);
    expect(res.status).toBe(201);
    expect(res.body.correo).toBe('nueva@correo.cl');
    expect(res.body.clave_hash).toBeUndefined();

    const repetido = await request(app).post('/api/usuarios').set('Authorization', `Bearer ${admin}`).send(nuevo);
    expect(repetido.status).toBe(409);
  });

  test('CP19: la clave queda guardada con bcrypt, nunca en texto plano', async () => {
    const { rows } = await db.query("SELECT clave_hash FROM usuarios WHERE correo = 'nueva@correo.cl'");
    expect(rows[0].clave_hash).toMatch(/^\$2[aby]\$12\$/);
    expect(rows[0].clave_hash).not.toContain('ClaveSegura1');
  });

  test('HU02-C3: una ayudante no puede crear usuarios (403)', async () => {
    const res = await request(app).post('/api/usuarios').set('Authorization', `Bearer ${ayudante}`)
      .send({ nombre: 'X Y', correo: 'x@y.cl', clave: '12345678', rol: 'administradora' });
    expect(res.status).toBe(403);
  });

  test('Clave de menos de 8 caracteres o rol inexistente se rechaza (400)', async () => {
    const res = await request(app).post('/api/usuarios').set('Authorization', `Bearer ${admin}`)
      .send({ nombre: 'X Y', correo: 'z@y.cl', clave: '123', rol: 'jefa' });
    expect(res.status).toBe(400);
    expect(res.body.detalles.map((d) => d.campo)).toEqual(expect.arrayContaining(['clave', 'rol']));
  });
});

describe('HU03 / HU04 - Productos y catálogo', () => {
  test('CP15: el catálogo se ve sin iniciar sesión y solo muestra productos activos', async () => {
    const res = await request(app).get('/api/productos');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body.every((p) => p.activo)).toBe(true);
  });

  test('CP08: una ayudante o un cliente no pueden crear productos (403)', async () => {
    const producto = { nombre: 'Brownie', precio: 5000 };
    expect((await request(app).post('/api/productos').set('Authorization', `Bearer ${ayudante}`).send(producto)).status).toBe(403);
    expect((await request(app).post('/api/productos').set('Authorization', `Bearer ${cliente}`).send(producto)).status).toBe(403);
  });

  test('CP12: la administradora crea, edita y desactiva un producto; el desactivado sale del catálogo', async () => {
    const creado = await request(app).post('/api/productos').set('Authorization', `Bearer ${admin}`)
      .send({ nombre: 'Brownie', descripcion: 'Con nueces', precio: 5000 });
    expect(creado.status).toBe(201);
    const id = creado.body.id;

    const editado = await request(app).put(`/api/productos/${id}`).set('Authorization', `Bearer ${admin}`)
      .send({ nombre: 'Brownie con nueces', precio: 5500 });
    expect(editado.body.precio).toBe(5500);

    await request(app).patch(`/api/productos/${id}/desactivar`).set('Authorization', `Bearer ${admin}`).expect(200);
    const catalogo = await request(app).get('/api/productos');
    expect(catalogo.body.find((p) => p.id === id)).toBeUndefined();
  });

  test('Precio 0, negativo o decimal se rechaza (400)', async () => {
    for (const precio of [0, -100, 10.5]) {
      const res = await request(app).post('/api/productos').set('Authorization', `Bearer ${admin}`).send({ nombre: 'Malo', precio });
      expect(res.status).toBe(400);
    }
  });

  test('CP14: se rechaza pedir subida de un .exe o de una imagen de 5 MB', async () => {
    const exe = await request(app).post('/api/productos/foto/url-subida').set('Authorization', `Bearer ${admin}`)
      .send({ tipo: 'application/x-msdownload', tamano: 1000 });
    const grande = await request(app).post('/api/productos/foto/url-subida').set('Authorization', `Bearer ${admin}`)
      .send({ tipo: 'image/png', tamano: 5 * 1024 * 1024 });
    expect(exe.status).toBe(400);
    expect(grande.status).toBe(400);
  });

  test('CP13 / CP14: una foto PNG real se sube y se ve; un archivo disfrazado de PNG se rechaza', async () => {
    const firma = await request(app).post('/api/productos/foto/url-subida').set('Authorization', `Bearer ${admin}`)
      .send({ tipo: 'image/png', tamano: 100 });
    expect(firma.status).toBe(200);
    const { fields, key } = firma.body;

    const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a5e6c9770000000049454e44ae426082', 'hex');
    const subida = await request(app).post('/api/dev-uploads')
      .field('key', fields.key).field('Content-Type', fields['Content-Type']).attach('file', png, 'torta.png');
    expect(subida.status).toBe(204);

    const falso = await request(app).post('/api/dev-uploads')
      .field('key', fields.key).field('Content-Type', 'image/png').attach('file', Buffer.from('MZ ejecutable'), 'virus.png');
    expect(falso.status).toBe(400);

    const producto = await request(app).post('/api/productos').set('Authorization', `Bearer ${admin}`)
      .send({ nombre: 'Torta con foto', precio: 20000, foto_key: key });
    expect(producto.body.foto_key).toBe(key);
    expect(producto.body.foto_url).toContain(key);
    expect((await request(app).get(producto.body.foto_url)).status).toBe(200);

    fs.rmSync(path.join(__dirname, '..', 'uploads-dev', key), { force: true });
  });
});

describe('Cliente rápido (pedidos de WhatsApp o Instagram)', () => {
  test('La ayudante crea un cliente sin correo, siempre con rol cliente y sin poder iniciar sesión', async () => {
    const res = await request(app).post('/api/usuarios/clientes').set('Authorization', `Bearer ${ayudante}`)
      .send({ nombre: 'Clienta WhatsApp', telefono: '+56977777777', rol: 'administradora' });
    expect(res.status).toBe(201);
    const { rows } = await db.query('SELECT rol, correo FROM usuarios WHERE id = $1', [res.body.id]);
    expect(rows[0]).toEqual({ rol: 'cliente', correo: null });
    const lista = await request(app).get('/api/usuarios/clientes').set('Authorization', `Bearer ${ayudante}`);
    expect(lista.body.some((c) => c.id === res.body.id)).toBe(true);
  });

  test('Sin teléfono se rechaza (400) y una cliente no puede crear clientes (403)', async () => {
    expect((await request(app).post('/api/usuarios/clientes').set('Authorization', `Bearer ${ayudante}`).send({ nombre: 'Sin Fono' })).status).toBe(400);
    expect((await request(app).post('/api/usuarios/clientes').set('Authorization', `Bearer ${cliente}`).send({ nombre: 'X Y', telefono: '+56911112222' })).status).toBe(403);
  });
});
