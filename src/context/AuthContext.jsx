import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const AuthContext = createContext(null);

async function request(url, body) {
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

/** `user` is undefined while the session is loading, null for guests, or { id, name, email, role }. */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined);

  useEffect(() => {
    request('/api/auth/me').then((d) => setUser(d.user)).catch(() => setUser(null));
  }, []);

  const login = useCallback(async (email, password) => {
    const d = await request('/api/auth/login', { email, password });
    setUser(d.user);
  }, []);

  const register = useCallback(async (name, email, password) => {
    const d = await request('/api/auth/register', { name, email, password });
    setUser(d.user);
  }, []);

  const logout = useCallback(async () => {
    await request('/api/auth/logout', {});
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading: user === undefined, login, register, logout }), [user, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
