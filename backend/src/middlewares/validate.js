// Aplica un esquema Zod a body, params o query. Si falla, responde 400
// indicando qué campo falló. Los datos ya validados quedan en req.valid.
const { AppError } = require('../utils/AppError');

function validate(esquemas) {
  return (req, _res, next) => {
    req.valid = req.valid || {};
    for (const parte of ['params', 'query', 'body']) {
      if (!esquemas[parte]) continue;
      const resultado = esquemas[parte].safeParse(req[parte] ?? {});
      if (!resultado.success) {
        const detalles = resultado.error.issues.map((i) => ({
          campo: i.path.join('.') || parte,
          mensaje: i.message,
        }));
        return next(new AppError(400, 'Revisa los datos ingresados', detalles));
      }
      req.valid[parte] = resultado.data;
    }
    next();
  };
}

module.exports = validate;
