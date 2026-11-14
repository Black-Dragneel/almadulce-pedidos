// CONTROLADOR - reporte de ventas (HU10).
const ReporteService = require('../services/ReporteService');

const ReporteController = {
  async ventas(req, res) {
    const { desde, hasta } = req.valid.query;
    res.json(await ReporteService.ventas(desde, hasta));
  },
};

module.exports = ReporteController;
