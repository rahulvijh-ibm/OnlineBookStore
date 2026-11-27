import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext.jsx';

const CatalogContext = createContext(null);

/**
 * Loads the catalog from the API. Prices already reflect any sale that is running.
 * Members-only books depend on the session, so the catalog reloads when the user logs in or out.
 */
export function CatalogProvider({ children }) {
  const { user } = useAuth();
  const userId = user === undefined ? undefined : (user?.id ?? null);
  const [books, setBooks] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (userId === undefined) return; // session still loading
    let ignore = false;
    fetch('/api/books')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Could not load books'))))
      .then((data) => { if (!ignore) { setBooks(data); setError(''); } })
      .catch((err) => { if (!ignore) setError(err.message); });
    return () => { ignore = true; };
  }, [userId]);

  const value = useMemo(() => {
    const list = books ?? [];
    const byId = new Map(list.map((b) => [b.id, b]));
    return {
      books: list,
      brands: [...new Set(list.map((b) => b.brand))].sort(),
      getBook: (id) => byId.get(Number(id)),
      loading: books === null && !error,
      error,
    };
  }, [books, error]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export const useCatalog = () => useContext(CatalogContext);
