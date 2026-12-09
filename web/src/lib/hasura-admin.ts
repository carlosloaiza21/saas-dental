import "server-only";

// Llamadas a Hasura con el ADMIN SECRET. SOLO en el servidor:
// el admin secret salta todos los permisos, nunca debe llegar al navegador.
export async function hasuraAdmin<T>(
  query: string,
  variables: Record<string, unknown> = {},
): Promise<T> {
  const res = await fetch(process.env.NEXT_PUBLIC_HASURA_GRAPHQL_URL!, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-hasura-admin-secret": process.env.HASURA_ADMIN_SECRET!,
    },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(json.errors[0].message);
  }
  return json.data as T;
}
