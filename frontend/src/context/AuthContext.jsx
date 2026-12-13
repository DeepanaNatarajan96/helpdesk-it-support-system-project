import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi, tokenStorage } from '../services/api';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // "loading" is true until we know whether a saved token is still valid.
  const [loading, setLoading] = useState(Boolean(tokenStorage.get()));
  const toast = useToast();

  // On first load, restore the session from a saved token.
  useEffect(() => {
    if (!tokenStorage.get()) return;
    authApi.me()
      .then((res) => setUser(res.data.user))
      .catch(() => tokenStorage.clear())
      .finally(() => setLoading(false));
  }, []);

  // The axios interceptor fires this when the token expires.
  useEffect(() => {
    const onForcedLogout = (event) => {
      setUser(null);
      toast.error(event.detail || 'Your session has expired. Please sign in again.');
    };
    window.addEventListener('helpdesk:logout', onForcedLogout);
    return () => window.removeEventListener('helpdesk:logout', onForcedLogout);
  }, [toast]);

  const login = useCallback(async (email, password) => {
    const res = await authApi.login({ email, password });
    tokenStorage.set(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const register = useCallback(async (data) => {
    const res = await authApi.register(data);
    tokenStorage.set(res.data.token);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const logout = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
