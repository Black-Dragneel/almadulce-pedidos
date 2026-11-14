const { request, app, tokenDe } = require('./helpers');
const db = require('../src/config/db');

afterAll(() => db.end());

describe('Seguridad', () => {
  test('CP20: JSON mal formado, ruta inexistente y error interno no revelan detalles técnicos', async () => {
    const malo = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"correo":');
    expect(malo.status).toBe(400);
    const noExiste = await request(app).get('/api/no-existe');
    expect(noExiste.status).toBe(404);

    const admin = await tokenDe('admin');
    const Pedido = require('../src/models/Pedido');
    const original = Pedido.listar;
    Pedido.listar = async () => { throw new Error('relation "tabla_secreta" does not exist'); };
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const interno = await request(app).get('/api/pedidos').set('Authorization', `Bearer ${admin}`);
    Pedido.listar = original;
    spy.mockRestore();

    expect(interno.status).toBe(500);
    for (const res of [malo, noExiste, interno]) {
      const texto = JSON.stringify(res.body);
      expect(texto).not.toMatch(/stack|tabla_secreta|relation|SELECT|at \//i);
    }
  });

  test('SEC-01: una inyección SQL en el correo no entra al sistema', async () => {
    const res = await request(app).post('/api/auth/login').send({ correo: "' OR '1'='1' --@x.cl", clave: 'x' });
    expect([400, 401]).toContain(res.status);
    expect(res.body.token).toBeUndefined();
  });

  test('CP21: el usuario de la aplicación no puede borrar filas ni eliminar tablas', async () => {
    await expect(db.query('DELETE FROM pagos')).rejects.toMatchObject({ code: '42501' });
    await expect(db.query('DROP TABLE pagos')).rejects.toMatchObject({ code: '42501' });
    await expect(db.query('TRUNCATE pedidos')).rejects.toMatchObject({ code: '42501' });
  });

  test('Cabeceras de seguridad activas (Helmet)', async () => {
    const res = await request(app).get('/api/salud');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
