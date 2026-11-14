// Pruebas unitarias de las reglas del Modelo (sin base de datos).
const PedidoService = require('../src/services/PedidoService');
const PagoService = require('../src/services/PagoService');

describe('Reglas de estado del pedido', () => {
  test('CP06: un pedido Entregado no puede volver a Pendiente (409)', () => {
    expect(() => PedidoService.validarTransicion('entregado', 'pendiente')).toThrow(expect.objectContaining({ status: 409 }));
  });
  test('Un pedido Cancelado no puede cambiar de estado (409)', () => {
    expect(() => PedidoService.validarTransicion('cancelado', 'en_preparacion')).toThrow(expect.objectContaining({ status: 409 }));
  });
  test('Pendiente -> En preparación -> Entregado está permitido', () => {
    expect(() => PedidoService.validarTransicion('pendiente', 'en_preparacion')).not.toThrow();
    expect(() => PedidoService.validarTransicion('en_preparacion', 'entregado')).not.toThrow();
  });
  test('No se puede saltar de Pendiente a Entregado', () => {
    expect(() => PedidoService.validarTransicion('pendiente', 'entregado')).toThrow(expect.objectContaining({ status: 409 }));
  });
});

describe('Reglas del detalle y de los abonos', () => {
  test('Un mismo producto repetido se agrupa sumando cantidades', () => {
    expect(PedidoService.agruparItems([{ producto_id: 1, cantidad: 2 }, { producto_id: 1, cantidad: 3 }]))
      .toEqual([{ producto_id: 1, cantidad: 5 }]);
  });
  test('Agrupado no puede superar 100 unidades por producto', () => {
    expect(() => PedidoService.agruparItems([{ producto_id: 1, cantidad: 60 }, { producto_id: 1, cantidad: 60 }]))
      .toThrow(expect.objectContaining({ status: 400 }));
  });
  test('Un abono mayor al saldo se rechaza (409)', () => {
    expect(() => PagoService.validarAbono({ estado: 'pendiente', saldo: 5000 }, 6000)).toThrow(expect.objectContaining({ status: 409 }));
  });
  test('Un abono igual al saldo se acepta', () => {
    expect(() => PagoService.validarAbono({ estado: 'pendiente', saldo: 5000 }, 5000)).not.toThrow();
  });
});
