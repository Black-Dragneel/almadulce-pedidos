const { request, app, tokenDe } = require('./helpers');
const db = require('../src/config/db');

afterAll(() => db.end());

describe('HU01 - Inicio de sesión', () => {
  test('CP02: correo y clave correctos entregan token y rol', async () => {
    const res = await request(app).post('/api/auth/login').send({ correo: 'admin@almadulce.cl', clave: 'AlmaDulce#Admin26' });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.usuario.rol).toBe('administradora');
    expect(res.body.usuario.clave_hash).toBeUndefined();
  });

  test('CP01: clave incorrecta y correo inexistente dan el mismo mensaje', async () => {
    const a = await request(app).post('/api/auth/login').send({ correo: 'admin@almadulce.cl', clave: 'incorrecta' });
    const b = await request(app).post('/api/auth/login').send({ correo: 'noexiste@correo.cl', clave: 'incorrecta' });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body.error).toBe('Credenciales inválidas');
    expect(b.body.error).toBe(a.body.error);
  });

  test('CP03: token falso o vencido responde 401', async () => {
    const jwt = require('jsonwebtoken');
    const vencido = jwt.sign({ sub: '1', rol: 'administradora' }, process.env.JWT_SECRET, { expiresIn: -10 });
    const falso = jwt.sign({ sub: '1', rol: 'administradora' }, 'otro_secreto_cualquiera_con_largo_suficiente');
    expect((await request(app).get('/api/pedidos').set('Authorization', `Bearer ${vencido}`)).status).toBe(401);
    expect((await request(app).get('/api/pedidos').set('Authorization', `Bearer ${falso}`)).status).toBe(401);
    expect((await request(app).get('/api/pedidos')).status).toBe(401);
  });

  test('CP03: un usuario desactivado no puede ingresar y su token deja de servir', async () => {
    const admin = await tokenDe('admin');
    const tokenJaviera = await tokenDe('javiera');
    const { rows } = await db.query("SELECT id FROM usuarios WHERE correo = 'javiera@correo.cl'");
    await request(app).patch(`/api/usuarios/${rows[0].id}/desactivar`).set('Authorization', `Bearer ${admin}`).expect(200);

    const login = await request(app).post('/api/auth/login').send({ correo: 'javiera@correo.cl', clave: 'AlmaDulce#Cli26' });
    expect(login.status).toBe(401);
    expect(login.body.error).toBe('Credenciales inválidas');
    expect((await request(app).get('/api/pedidos').set('Authorization', `Bearer ${tokenJaviera}`)).status).toBe(401);

    await request(app).patch(`/api/usuarios/${rows[0].id}/activar`).set('Authorization', `Bearer ${admin}`).expect(200);
  });
});

describe('Registro público de clientes', () => {
  test('Crea la cuenta siempre como cliente, aunque se intente enviar otro rol', async () => {
    const res = await request(app).post('/api/auth/registro')
      .send({ nombre: 'Persona Nueva', correo: 'Nueva.Persona@correo.cl', clave: 'ClaveSegura1', rol: 'administradora' });
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.usuario).toMatchObject({ correo: 'nueva.persona@correo.cl', rol: 'cliente' });
  });

  test('Correo repetido da 409 y clave corta da 400', async () => {
    const repetido = await request(app).post('/api/auth/registro').send({ nombre: 'Otra', correo: 'camila@correo.cl', clave: 'ClaveSegura1' });
    expect(repetido.status).toBe(409);
    const corta = await request(app).post('/api/auth/registro').send({ nombre: 'Otra', correo: 'otra@correo.cl', clave: '123' });
    expect(corta.status).toBe(400);
  });
});
