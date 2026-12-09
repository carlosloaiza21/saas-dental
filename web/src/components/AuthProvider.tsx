"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { readClaims, type Claims } from "@/lib/claims";

type AuthState = {
  supabase: SupabaseClient;
  session: Session | null;
  claims: Claims | null;
  loading: boolean;
  signOut: () => Promise<void>;
  refresh: () => Promise<Claims | null>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  const value: AuthState = {
    supabase,
    session,
    claims: readClaims(session?.access_token),
    loading,
    signOut: async () => {
      await supabase.auth.signOut();
      window.location.href = "/login";
    },
    // Pide un token nuevo (el hook vuelve a correr y trae la clínica/rol actualizados)
    refresh: async () => {
      const { data } = await supabase.auth.refreshSession();
      setSession(data.session);
      return readClaims(data.session?.access_token);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>");
  return ctx;
}
