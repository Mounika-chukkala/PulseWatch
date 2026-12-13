import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearSession, REFRESH_KEY, saveSession, TOKEN_KEY } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem(TOKEN_KEY);

    if (!token) {
      setLoading(false);
      return undefined;
    }

    api
      .get('/api/auth/me')
      .then((response) => {
        if (active) setUser(response.data.data);
      })
      .catch(() => {
        clearSession();
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener('pulsewatch:unauthorized', onUnauthorized);
    return () => window.removeEventListener('pulsewatch:unauthorized', onUnauthorized);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      async login(payload) {
        const response = await api.post('/api/auth/login', payload);
        saveSession(response.data.data.token, response.data.data.refreshToken);
        setUser(response.data.data.user);
        return response.data.data.user;
      },
      async register(payload) {
        const response = await api.post('/api/auth/register', payload);
        saveSession(response.data.data.token, response.data.data.refreshToken);
        setUser(response.data.data.user);
        return response.data.data.user;
      },
      logout() {
        const refreshToken = localStorage.getItem(REFRESH_KEY);
        clearSession();
        setUser(null);
        if (refreshToken) {
          api.post('/api/auth/logout', { refreshToken }).catch(() => {});
        }
      },
    }),
    [user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
