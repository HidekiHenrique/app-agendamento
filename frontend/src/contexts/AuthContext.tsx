import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { authApi } from '../api/resources';
import { clearSession, getToken, loadSavedUser, saveSession } from '../api/session';
import type { Role, Session, User } from '../api/types';

type SignupData = Parameters<typeof authApi.signup>[0];

interface AuthContextType {
  loggedIn: boolean;
  user: User | null;
  role: Role | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (data: SignupData) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(getToken);
  const [user, setUser] = useState<User | null>(loadSavedUser);

  function startSession({ accessToken, user: newUser }: Session) {
    saveSession(accessToken, newUser);
    setToken(accessToken);
    setUser(newUser);
  }

  async function login(email: string, password: string) {
    startSession(await authApi.login(email, password));
  }

  async function signup(data: SignupData) {
    startSession(await authApi.signup(data));
  }

  function logout() {
    clearSession();
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        loggedIn: Boolean(token && user),
        user,
        role: user?.role ?? null,
        login,
        signup,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth precisa ser usado dentro de um <AuthProvider>');
  }
  return context;
}
