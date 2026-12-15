import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ChefHat, ShieldCheck } from "lucide-react";

import { Decoracao } from "@/components/acesso";
import { Skeleton } from "@/components/ui/skeleton";
import { googleAtivo } from "@/lib/auth";
import { obterSessao } from "@/lib/negocio-atual";
import { ehSuperAdmin } from "@/lib/papeis";

import { FormEntrarAdmin } from "./form-entrar-admin";

export const metadata: Metadata = {
  title: "Painel administrativo · foodlilly",
  robots: { index: false, follow: false },
};

/** Só caminhos do painel (nunca a área do cliente nem sites de fora). */
const destinoPainel = (v: unknown) =>
  typeof v === "string" &&
  (v === "/admin" || v.startsWith("/admin/") || v.startsWith("/admin?")) &&
  !v.startsWith("/admin/entrar")
    ? v
    : "/admin";

/**
 * Login do painel do SuperAdmin: separado do login do cliente (sem cadastro,
 * sem links para o site). O Google só abre sessão da conta do SuperAdmin.
 */
export default function Page({ searchParams }: PageProps<"/admin/entrar">) {
  return (
    <main className="relative flex min-h-dvh flex-1 items-center justify-center overflow-hidden bg-gradient-to-br from-primary via-primary to-primary-strong px-4 py-10">
      <Decoracao />
      <div className="relative w-full max-w-sm rounded-3xl bg-card p-6 shadow-2xl shadow-black/30 animate-in fade-in zoom-in-95 duration-500 motion-reduce:animate-none sm:p-8">
        <div className="mb-6 flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-xl bg-highlight text-highlight-foreground shadow-sm">
            <ChefHat className="size-5" />
          </span>
          <span className="text-lg font-bold tracking-tight text-primary">foodlilly</span>
          <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-primary-foreground">
            <ShieldCheck className="size-3.5 text-highlight" />
            Admin
          </span>
        </div>
        <Suspense fallback={<Carregando />}>
          <Conteudo searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function Conteudo({
  searchParams,
}: {
  searchParams: PageProps<"/admin/entrar">["searchParams"];
}) {
  const sp = await searchParams;
  const voltar = destinoPainel(sp.voltar);
  // Já logado como SuperAdmin: segue para o painel.
  const sessao = await obterSessao();
  if (sessao && ehSuperAdmin(sessao.user.email)) redirect(voltar);
  return (
    <FormEntrarAdmin
      voltar={voltar}
      google={googleAtivo}
      erroGoogle={sp.erro === "google"}
    />
  );
}

function Carregando() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-11" />
      <Skeleton className="h-11" />
      <Skeleton className="h-11" />
    </div>
  );
}
