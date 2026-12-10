import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Corre antes de cada página:
// 1) refresca la sesión de Supabase (cookies)
// 2) si no hay usuario, manda a /login
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isLogin = path.startsWith("/login");
  const isApi = path.startsWith("/api");
  // La página de invitación se puede ver sin sesión (dice a qué clínica te invitaron)
  const isInvite = path.startsWith("/invitacion");
  // El enlace de "olvidé mi contraseña" llega sin sesión: la crea la propia página con el ?code=
  const isReset = path.startsWith("/restablecer");

  if (!user && !isLogin && !isApi && !isInvite && !isReset) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (user && isLogin) {
    const url = request.nextUrl.clone();
    url.pathname = safeNext(request.nextUrl.searchParams.get("next")) ?? "/agenda";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

// Solo rutas internas ("/algo"), nunca "//otro-sitio.com": evita redirecciones a sitios externos
function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
