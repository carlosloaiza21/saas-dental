"use client";

import { useMemo } from "react";
import { ApolloClient, ApolloProvider, HttpLink, InMemoryCache, from } from "@apollo/client";
import { setContext } from "@apollo/client/link/context";
import { useAuth } from "./AuthProvider";

// Apollo manda cada query a Hasura con el token de Supabase en el header.
// Hasura valida el token y aplica los permisos del rol (owner/doctor/receptionist).
export function ApolloWrapper({ children }: { children: React.ReactNode }) {
  const { supabase } = useAuth();

  const client = useMemo(() => {
    const http = new HttpLink({ uri: process.env.NEXT_PUBLIC_HASURA_GRAPHQL_URL });

    const auth = setContext(async (_, { headers }) => {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      return {
        headers: {
          ...headers,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      };
    });

    return new ApolloClient({
      link: from([auth, http]),
      cache: new InMemoryCache(),
      defaultOptions: {
        watchQuery: { fetchPolicy: "cache-and-network" },
      },
    });
  }, [supabase]);

  return <ApolloProvider client={client}>{children}</ApolloProvider>;
}
