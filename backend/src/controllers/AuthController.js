// CONTROLADOR - recibe la petición, llama al servicio y responde. Sin reglas de negocio.
const AuthService = require('../services/AuthService');

const AuthController = {
  async login(req, res) {
    const { correo, clave } = req.valid.body;
    res.json(await AuthService.login(correo, clave));
  },

  perfil(req, res) {
    res.json({ usuario: req.usuario });
  },
};

module.exports = AuthController;
