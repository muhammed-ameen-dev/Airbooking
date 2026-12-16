import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { fetchCurrentUser, loginUser, registerUser } from '../api/authApi';
import {
  clearStoredSession,
  extractErrorMessage,
  getStoredAccessToken,
  getStoredUser,
  registerUnauthorizedHandler,
  setStoredSession,
} from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [isLoading, setIsLoading] = useState(() => Boolean(getStoredAccessToken()));

  const logout = useCallback(() => {
    clearStoredSession();
    setUser(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(logout);
    return () => registerUnauthorizedHandler(null);
  }, [logout]);

  const refreshProfile = useCallback(async () => {
    const token = getStoredAccessToken();
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return null;
    }

    try {
      const profile = await fetchCurrentUser();
      setStoredSession({ user: profile });
      setUser(profile);
      return profile;
    } catch {
      clearStoredSession();
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (getStoredAccessToken()) {
      refreshProfile();
    } else {
      setIsLoading(false);
    }
  }, [refreshProfile]);

  const login = useCallback(async (credentials) => {
    const data = await loginUser(credentials);
    setStoredSession({
      access: data.access,
      refresh: data.refresh,
      user: data.user,
    });
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    return registerUser(payload);
  }, []);

  const isAuthenticated = Boolean(user && getStoredAccessToken());
  const isAdmin = Boolean(isAuthenticated && user?.is_staff);
  const isApproved = Boolean(
    isAuthenticated && (user?.is_staff || user?.approval_status === 'Approved')
  );

  const value = useMemo(
    () => ({
      user,
      isAuthenticated,
      isAdmin,
      isApproved,
      isLoading,
      login,
      register,
      logout,
      refreshProfile,
      extractErrorMessage,
    }),
    [user, isAuthenticated, isAdmin, isApproved, isLoading, login, register, logout, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return context;
}
