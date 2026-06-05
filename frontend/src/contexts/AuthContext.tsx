import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { adminLogin, getCurrentUser, login, register } from '../lib/api';
import { AuthUser, Profile } from '../types/database';

interface AuthContextType {
  user: AuthUser | null;
  profile: Profile | null;
  token: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signInAdmin: (email: string, password: string) => Promise<{ error: any }>;
  signUp: (email: string, password: string, fullName: string, role: 'admin' | 'faculty' | 'student') => Promise<{ error: any }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const bootstrapAuth = async () => {
      const storedToken = localStorage.getItem('eduguard_access_token');
      if (!storedToken) {
        setLoading(false);
        return;
      }

      try {
        const current = await getCurrentUser(storedToken);
        setToken(storedToken);
        setUser(current);
        setProfile({
          id: current.id,
          email: current.email,
          full_name: current.full_name,
          role: current.role,
          created_at: current.created_at,
        });
      } catch {
        localStorage.removeItem('eduguard_access_token');
      } finally {
        setLoading(false);
      }
    };

    bootstrapAuth();
  }, []);

  const applySession = (accessToken: string, authUser: AuthUser) => {
    localStorage.setItem('eduguard_access_token', accessToken);
    setToken(accessToken);
    setUser(authUser);
    setProfile({
      id: authUser.id,
      email: authUser.email,
      full_name: authUser.full_name,
      role: authUser.role,
      created_at: authUser.created_at,
    });
  };

  const signIn = async (email: string, password: string) => {
    try {
      const result = await login({ email, password });
      applySession(result.access_token, result.user);
      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const signInAdmin = async (email: string, password: string) => {
    try {
      const result = await adminLogin({ email, password });
      applySession(result.access_token, result.user);
      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const signUp = async (email: string, password: string, fullName: string, role: 'admin' | 'faculty' | 'student') => {
    try {
      const result = await register({
        full_name: fullName,
        email,
        password,
        role,
      });
      applySession(result.access_token, result.user);
      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const signOut = async () => {
    localStorage.removeItem('eduguard_access_token');
    setUser(null);
    setToken(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider value={{ user, profile, token, loading, signIn, signInAdmin, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
