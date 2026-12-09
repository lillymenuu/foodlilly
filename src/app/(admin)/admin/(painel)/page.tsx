import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CircleDollarSign,
  Hourglass,
  MessageCircle,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
  UserX,
  type LucideIcon,
} from "lucide-react";
import { connection } from "next/server";
import { cn } from "cn";

import { Skeleton } from "@/components/ui/skeleton";
import { formatarMoeda } from "@/lib/numero-br";
import { exigirSuperAdmin } from "@/lib/superadmin";
import { iniciais } from "@/lib/texto";

import {
  CardConversao,
  GraficoCadastros,
  GraficoEvolucao,
} from "@/app/(admin)/admin/_componentes/graficos-admin";
import { CardRegioes } from "@/app/(admin)/admin/_componentes/card-regioes";
import { SeloSituacao } from "@/app/(admin)/admin/_componentes/selo-situacao";
import { carregarClientes } from "@/app/(admin)/admin/dados";
import { indicadores } from "@/app/(admin)/admin/indicadores";
import {
  dataHora,
  linkWhatsapp,
  telefoneTexto,
  type Cliente,
} from "@/app/(admin)/admin/tipos";

export default function Page() {
  return (
    <Suspense fallback={<Carregando />}>
      <VisaoGeral />
    </Suspense>
  );
}

function Carregando() {
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-2xl" />
    </>
  );
}

async function VisaoGeral() {
  await connection();
  await exigirSuperAdmin();
  const { clientes, pagamentos } = await carregarClientes();
  const n = indicadores(clientes, pagamentos);

  const acabando = n.testesAcabando;

  return (
    <>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Visão geral</h1>
        <p className="text-sm text-muted-foreground">
          Acompanhe os cadastros, os testes grátis e as assinaturas.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-6">
        <Indicador
          icone={Users}
          rotulo="Clientes"
          valor={n.total.toLocaleString("pt-BR")}
          detalhe={`${n.hoje} hoje`}
        />
        <Indicador
          icone={UserPlus}
          rotulo="Novos em 7 dias"
          valor={n.semana.toLocaleString("pt-BR")}
          variacao={n.variacaoSemana}
          detalhe="vs. 7 dias antes"
        />
        <Indicador
          icone={Hourglass}
          rotulo="Em teste grátis"
          valor={n.emTeste.toLocaleString("pt-BR")}
          detalhe={
            acabando.length
              ? `${acabando.length} acabando em 3 dias`
              : "nenhum acabando"
          }
        />
        <Indicador
          icone={CircleDollarSign}
          rotulo="Assinantes ativos"
          valor={n.assinantes.toLocaleString("pt-BR")}
          detalhe={n.isentos ? `+ ${n.isentos} isento(s)` : "com plano em dia"}
          destaque
        />
        <Indicador
          icone={UserX}
          rotulo="Vencidos"
          valor={n.vencidos.toLocaleString("pt-BR")}
          detalhe={
            n.bloqueados ? `+ ${n.bloqueados} bloqueado(s)` : "sem acesso"
          }
        />
        <Indicador
          icone={TrendingUp}
          rotulo="Recebido no mês"
          valor={formatarMoeda(n.receitaMes)}
          variacao={n.variacaoReceita}
          detalhe="vs. mês anterior"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <GraficoCadastros porDia={n.porDia} porSemana={n.porSemana} />
        </div>
        <CardConversao conversao={n.conversao} emTeste={n.emTeste} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <GraficoEvolucao evolucao={n.evolucao} />
        </div>
        <CardRegioes regioes={n.porRegiao} total={n.total} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <CadastrosRecentes clientes={clientes.slice(0, 8)} />
        <TestesAcabando clientes={acabando} />
      </div>
    </>
  );
}

function Indicador({
  icone: Icone,
  rotulo,
  valor,
  detalhe,
  variacao,
  destaque,
}: {
  icone: LucideIcon;
  rotulo: string;
  valor: string;
  detalhe?: string;
  /** Fração (0,12 = +12%); null = sem base de comparação. */
  variacao?: number | null;
  destaque?: boolean;
}) {
  const sobe = (variacao ?? 0) >= 0;
  return (
    <article
      className={cn(
        "flex flex-col gap-4 rounded-2xl p-5 ring-1",
        destaque
          ? "bg-gradient-to-br from-primary to-primary-strong text-primary-foreground ring-primary"
          : "bg-card ring-foreground/10",
      )}
    >
      <span
        className={cn(
          "flex size-11 items-center justify-center rounded-xl",
          destaque
            ? "bg-highlight text-highlight-foreground"
            : "bg-primary-soft text-primary",
        )}
      >
        <Icone className="size-5" />
      </span>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <p
            className={cn(
              "text-sm",
              destaque ? "text-primary-foreground/75" : "text-muted-foreground",
            )}
          >
            {rotulo}
          </p>
          <p className="truncate text-2xl font-bold tracking-tight tabular-nums">
            {valor}
          </p>
        </div>
        {variacao !== undefined && variacao !== null && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums",
              sobe
                ? "bg-success/12 text-success"
                : "bg-destructive/10 text-destructive",
            )}
          >
            {sobe ? (
              <TrendingUp className="size-3.5" />
            ) : (
              <TrendingDown className="size-3.5" />
            )}
            {`${sobe ? "+" : ""}${(variacao * 100).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`}
          </span>
        )}
      </div>
      {detalhe && (
        <p
          className={cn(
            "-mt-2 text-xs",
            destaque ? "text-primary-foreground/70" : "text-muted-foreground",
          )}
        >
          {detalhe}
        </p>
      )}
    </article>
  );
}

function AvatarCliente({ nome }: { nome: string }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">
      {iniciais(nome)}
    </span>
  );
}

function CadastrosRecentes({ clientes }: { clientes: Cliente[] }) {
  return (
    <section className="flex flex-col rounded-2xl bg-card ring-1 ring-foreground/10 xl:col-span-2">
      <div className="flex items-center justify-between gap-3 p-5 pb-3 sm:px-6">
        <div>
          <h2 className="font-semibold">Cadastros recentes</h2>
          <p className="text-sm text-muted-foreground">
            Os últimos clientes que entraram
          </p>
        </div>
        <Link
          href="/admin/clientes"
          className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium ring-1 ring-foreground/10 transition-colors hover:bg-muted"
        >
          Ver todos
          <ArrowRight className="size-4" />
        </Link>
      </div>
      {clientes.length === 0 ? (
        <p className="px-6 pb-8 text-sm text-muted-foreground">
          Nenhum cadastro ainda.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y text-left text-xs text-muted-foreground">
                <th className="px-5 py-2.5 font-medium sm:px-6">Cliente</th>
                <th className="hidden px-3 py-2.5 font-medium md:table-cell">
                  Telefone
                </th>
                <th className="hidden px-3 py-2.5 font-medium sm:table-cell">
                  Cadastro
                </th>
                <th className="px-5 py-2.5 font-medium sm:px-6">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {clientes.map((c) => (
                <tr key={c.usuarioId}>
                  <td className="px-5 py-3 sm:px-6">
                    <div className="flex items-center gap-3">
                      <AvatarCliente nome={c.nome} />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{c.nome}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {c.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="hidden px-3 py-3 whitespace-nowrap text-muted-foreground md:table-cell">
                    {telefoneTexto(c.telefone, c.pais) || "–"}
                  </td>
                  <td className="hidden px-3 py-3 whitespace-nowrap text-muted-foreground sm:table-cell">
                    {dataHora(c.cadastroEm)}
                  </td>
                  <td className="px-5 py-3 sm:px-6">
                    <SeloSituacao cliente={c} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function TestesAcabando({ clientes }: { clientes: Cliente[] }) {
  return (
    <section className="flex flex-col rounded-2xl bg-card ring-1 ring-foreground/10">
      <div className="flex items-start gap-3 p-5 pb-3 sm:px-6">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-highlight-soft text-highlight-foreground">
          <CalendarClock className="size-4.5" />
        </span>
        <div>
          <h2 className="font-semibold">Testes acabando</h2>
          <p className="text-sm text-muted-foreground">
            Vencem em até 3 dias: bom momento para chamar no WhatsApp
          </p>
        </div>
      </div>
      {clientes.length === 0 ? (
        <p className="px-5 pb-6 text-sm text-muted-foreground sm:px-6">
          Nenhum teste acabando agora.
        </p>
      ) : (
        <ul className="divide-y border-t">
          {clientes.map((c) => {
            const zap = linkWhatsapp(
              c.telefone,
              c.pais,
              `Olá, ${c.nome.split(" ")[0]}! Aqui é do foodlilly. Seu teste grátis termina em breve. Posso te ajudar a escolher um plano?`,
            );
            return (
              <li
                key={c.usuarioId}
                className="flex items-center gap-3 px-5 py-3 sm:px-6"
              >
                <AvatarCliente nome={c.nome} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{c.nome}</p>
                  <SeloSituacao cliente={c} />
                </div>
                {zap && (
                  <a
                    href={zap}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Chamar ${c.nome} no WhatsApp`}
                    title="Chamar no WhatsApp"
                    className="flex size-9 items-center justify-center rounded-lg text-success ring-1 ring-foreground/10 transition-colors hover:bg-success/10"
                  >
                    <MessageCircle className="size-4" />
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
