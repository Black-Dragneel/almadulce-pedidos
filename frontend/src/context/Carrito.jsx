import { createContext, useContext, useMemo, useState } from 'react';

// Carrito de la cliente: vive solo en memoria mientras arma su pedido.
const CarritoContext = createContext(null);

export function CarritoProvider({ children }) {
  const [items, setItems] = useState({}); // { [producto_id]: { producto, cantidad } }

  const valor = useMemo(() => {
    const lista = Object.values(items);
    return {
      lista,
      cantidad: lista.reduce((s, i) => s + i.cantidad, 0),
      total: lista.reduce((s, i) => s + i.cantidad * i.producto.precio, 0),
      cantidadDe: (id) => items[id]?.cantidad || 0,
      cambiar(producto, delta) {
        setItems((prev) => {
          const actual = prev[producto.id]?.cantidad || 0;
          const nueva = Math.max(0, Math.min(100, actual + delta));
          const copia = { ...prev };
          if (nueva === 0) delete copia[producto.id];
          else copia[producto.id] = { producto, cantidad: nueva };
          return copia;
        });
      },
      vaciar: () => setItems({}),
    };
  }, [items]);

  return <CarritoContext.Provider value={valor}>{children}</CarritoContext.Provider>;
}

export const useCarrito = () => useContext(CarritoContext);
