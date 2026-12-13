import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/auth.api.js';
import { setUnauthorizedHandler } from '../api/client.js';
import {
  clearStoredCredential,
  getStoredCredential,
  setStoredCredential,
} from './token-storage.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [status, setStatus] = useState('checking'); // 'checking' | 'authenticated' | 'unauthenticated'
  const [user, setUser] = useState(null);

  const clearSession = useCallback(() => {
    clearStoredCredential();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    let active = true;
    const credential = getStoredCredential();

    if (!credential) {
      setStatus('unauthenticated');
      setUser(null);
      return;
    }

    authApi
      .me()
      .then((teacher) => {
        if (!active) return;
        setUser(teacher);
        setStatus('authenticated');
      })
      .catch(() => {
        if (!active) return;
        clearSession();
      });

    return () => {
      active = false;
    };
  }, [clearSession]);

  const signIn = useCallback(async ({ email, password }) => {
    const result = await authApi.login({ email, password });
    setStoredCredential(result.credential);
    setUser(result.user);
    setStatus('authenticated');
    return result.user;
  }, []);

  const signOut = useCallback(async () => {
    try {
      if (getStoredCredential()) {
        await authApi.logout();
      }
    } catch {
      // Clear local session even if server revocation already expired
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const updateUser = useCallback((updatedTeacher) => {
    setUser(updatedTeacher);
  }, []);

  const value = useMemo(
    () => ({
      status,
      user,
      isAuthenticated: status === 'authenticated' && Boolean(user),
      isChecking: status === 'checking',
      signIn,
      signOut,
      updateUser,
      clearSession,
    }),
    [status, user, signIn, signOut, updateUser, clearSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
