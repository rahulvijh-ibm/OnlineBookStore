import { createContext, useContext, useMemo, useState } from 'react';
import { useCatalog } from './CatalogContext.jsx';

const CartContext = createContext(null);

// Seeded with two items so the checkout/payment screens can be tested straight away.
const initialCart = [{ id: 7, qty: 1 }, { id: 3, qty: 1 }];

export function CartProvider({ children }) {
  const { getBook } = useCatalog();
  const [lines, setLines] = useState(initialCart);

  const value = useMemo(() => {
    // Lines whose book is not in the catalog (yet) are skipped, e.g. while the catalog is loading.
    const items = lines.map((l) => ({ ...getBook(l.id), qty: l.qty })).filter((i) => i.id);
    const price = items.reduce((s, i) => s + i.price * i.qty, 0);
    return {
      items,
      count: items.reduce((s, i) => s + i.qty, 0),
      price,
      add: (id, qty = 1) =>
        setLines((ls) =>
          ls.some((l) => l.id === id) ? ls.map((l) => (l.id === id ? { ...l, qty: l.qty + qty } : l)) : [...ls, { id, qty }],
        ),
      setQty: (id, qty) =>
        setLines((ls) => (qty < 1 ? ls.filter((l) => l.id !== id) : ls.map((l) => (l.id === id ? { ...l, qty } : l)))),
      clear: () => setLines([]),
    };
  }, [lines, getBook]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
