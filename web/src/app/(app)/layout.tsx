"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@apollo/client";
import { useAuth } from "@/components/AuthProvider";
import { MY_CLINIC } from "@/lib/graphql";
import { ROLE_LABELS } from "@/lib/claims";

const NAV = [
  { href: "/agenda", label: "Agenda", icon: "📅" },
  { href: "/pacientes", label: "Pacientes", icon: "🧑" },
  { href: "/doctores", label: "Doctores", icon: "🩺" },
  { href: "/equipo", label: "Equipo", icon: "👥", ownerOnly: true },
  { href: "/ajustes", label: "Ajustes", icon: "⚙️" },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { session, claims, loading, signOut } = useAuth();
  const ready = !loading && !!claims?.clinicId;

  // Sin clínica todavía → a crearla
  useEffect(() => {
    if (loading) return;
    if (!session) router.replace("/login");
    else if (!claims?.clinicId) router.replace("/onboarding");
  }, [loading, session, claims, router]);

  const { data } = useQuery<{ clinics: { id: string; name: string }[] }>(MY_CLINIC, { skip: !ready });
  const clinicName = data?.clinics[0]?.name ?? "…";

  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">Cargando…</div>;
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col border-b border-slate-200 bg-white md:h-screen md:w-56 md:border-b-0 md:border-r md:sticky md:top-0">
        <div className="flex items-center gap-2 px-4 py-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600 text-white">🦷</span>
          <span className="truncate text-sm font-semibold">{clinicName}</span>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible">
          {NAV.filter((item) => !item.ownerOnly || claims?.role === "owner").map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${
                  active ? "bg-teal-50 font-medium text-teal-800" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <span>{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
          <button onClick={signOut} className="ml-auto rounded-lg px-3 py-2 text-sm text-slate-500 md:hidden">
            Salir
          </button>
        </nav>
        <div className="mt-auto hidden border-t border-slate-100 px-4 py-3 text-xs text-slate-500 md:block">
          <div className="truncate">{session?.user.email}</div>
          <div className="mb-2">{claims ? ROLE_LABELS[claims.role] : ""}</div>
          <button onClick={signOut} className="text-teal-700 hover:underline">
            Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
    </div>
  );
}
