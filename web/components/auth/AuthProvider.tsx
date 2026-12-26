'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AUTH_MODE, ApiRequestError, fetchMe, loginAccount, registerAccount } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';
import { getSupabase } from '@/lib/supabase';
import type { AuthUser, LoginPayload, RegisterPayload } from '@/lib/types';

const STORAGE_KEY = 'kantin-auth-v1';

export interface RegisterResult {
  user: AuthUser | null;
  needsEmailConfirmation: boolean;
}

interface AuthContextValue {
  mode: 'dev' | 'supabase';
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  login(input: LoginPayload): Promise<AuthUser>;
  register(input: RegisterPayload): Promise<RegisterResult>;
  logout(): Promise<void>;
}

interface StoredSession {
  token: string;
  user: AuthUser;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredSession(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.token === 'string' && parsed.user && typeof parsed.user.email === 'string') {
      return parsed as StoredSession;
    }
  } catch {
    /* storage unavailable or corrupt */
  }
  return null;
}

function friendlySupabaseError(t: (key: string) => string, message: string | undefined): string {
  const text = (message ?? '').toLowerCase();
  if (text.includes('invalid login credentials')) return t('Incorrect email or password.');
  if (text.includes('email not confirmed'))
    return t('Please confirm your email address first — check your inbox for the link.');
  if (text.includes('already registered') || text.includes('already been registered')) {
    return t('This email is already registered. Please sign in instead.');
  }
  if (text.includes('password should be at least')) return t('Password must be at least 8 characters.');
  if (text.includes('rate limit') || text.includes('too many'))
    return t('Too many attempts. Please wait a moment and try again.');
  if (text.includes('unable to validate email')) return t('Please enter a valid email address.');
  return message || t('Something went wrong while signing in. Please try again.');
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const setSession = useCallback((next: StoredSession | null) => {
    setToken(next?.token ?? null);
    setUser(next?.user ?? null);
    if (AUTH_MODE === 'dev') {
      try {
        if (next) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        else window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* storage unavailable */
      }
    }
  }, []);

  useEffect(() => {
    let active = true;

    if (AUTH_MODE === 'dev') {
      const stored = readStoredSession();
      if (!stored) {
        setLoading(false);
        return;
      }
      setToken(stored.token);
      setUser(stored.user);
      fetchMe(stored.token)
        .then((fresh) => {
          if (active) setSession({ token: stored.token, user: fresh });
        })
        .catch((error) => {
          if (active && error instanceof ApiRequestError && (error.status === 401 || error.status === 403)) {
            setSession(null);
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }

    const supabase = getSupabase();
    if (!supabase) {
      setLoading(false);
      return;
    }

    let sequence = 0;
    const applySession = async (session: { access_token: string } | null) => {
      const mine = ++sequence;
      if (!session?.access_token) {
        if (active && mine === sequence) {
          setSession(null);
          setLoading(false);
        }
        return;
      }
      const accessToken = session.access_token;
      try {
        const verified = await fetchMe(accessToken);
        if (active && mine === sequence) setSession({ token: accessToken, user: verified });
      } catch (error) {
        if (active && mine === sequence && error instanceof ApiRequestError && error.status === 401) {
          setSession(null);
          void supabase.auth.signOut();
        }
      } finally {
        if (active && mine === sequence) setLoading(false);
      }
    };

    void supabase.auth.getSession().then(({ data }) => applySession(data.session));
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      void applySession(session);
    });
    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [setSession]);

  const login = useCallback(
    async (input: LoginPayload): Promise<AuthUser> => {
      const email = input.email.trim().toLowerCase();
      if (AUTH_MODE === 'dev') {
        const session = await loginAccount({ email, password: input.password });
        setSession(session);
        return session.user;
      }
      const supabase = getSupabase();
      if (!supabase)
        throw new Error(
          t(
            'Supabase Auth is not configured for this deployment. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.'
          )
        );
      const { data, error } = await supabase.auth.signInWithPassword({ email, password: input.password });
      if (error || !data.session) throw new Error(friendlySupabaseError(t, error?.message));
      let verified: AuthUser;
      try {
        verified = await fetchMe(data.session.access_token);
      } catch (verifyError) {
        await supabase.auth.signOut().catch(() => undefined);
        throw verifyError;
      }
      setSession({ token: data.session.access_token, user: verified });
      return verified;
    },
    [setSession, t]
  );

  const register = useCallback(
    async (input: RegisterPayload): Promise<RegisterResult> => {
      const clean = {
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        password: input.password,
        role: input.role,
      };
      if (AUTH_MODE === 'dev') {
        const session = await registerAccount(clean);
        setSession(session);
        return { user: session.user, needsEmailConfirmation: false };
      }
      const supabase = getSupabase();
      if (!supabase)
        throw new Error(
          t(
            'Supabase Auth is not configured for this deployment. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.'
          )
        );
      const { data, error } = await supabase.auth.signUp({
        email: clean.email,
        password: clean.password,
        options: { data: { full_name: clean.name, requested_role: clean.role } },
      });
      if (error) throw new Error(friendlySupabaseError(t, error.message));
      if (!data.session) return { user: null, needsEmailConfirmation: true };
      const verified = await fetchMe(data.session.access_token);
      setSession({ token: data.session.access_token, user: verified });
      return { user: verified, needsEmailConfirmation: false };
    },
    [setSession, t]
  );

  const logout = useCallback(async () => {
    setSession(null);
    if (AUTH_MODE === 'supabase') {
      await getSupabase()?.auth.signOut().catch(() => undefined);
    }
  }, [setSession]);

  const value = useMemo<AuthContextValue>(
    () => ({ mode: AUTH_MODE, user, token, loading, login, register, logout }),
    [user, token, loading, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>.');
  return context;
}
