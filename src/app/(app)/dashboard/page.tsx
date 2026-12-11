import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  Crown,
  PackageOpen,
  TrendingUp,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { connection } from "next/server";
import { cn } from "cn";

import { Indicador } from "@/components/indicador";
import { LarguraTotal } from "@/components/largura-total";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { planoPorChave } from "@/config/planos";
import {
  acessoDo,
  obterNegocioAtual,
  obterNegocioAtualId,
  obterUsuarioAtual,
} from "@/lib/negocio-atual";
import { formatarMoeda } from "@/lib/numero-br";

import { SITUACOES, type Situacao } from "../modulo-estoque/_comum/tipos";
import { GRUPOS } from "../modulo-financeiro/contas/catalogo-categorias";
import { AvisoBoasVindas } from "./aviso-boas-vindas";
import {
  carregarDashboard,
  type DadosDashboard,
  type LancamentoRecente,
} from "./dados";
import {
  CardMeta,
  Cabecalho,
  GraficoFinanceiro,
  GraficoMargens,
  Vazio,
} from "./graficos";

export const metadata: Metadata = { title: "Dashboard · foodlilly" };

export default function DashboardPage() {
  // Um só <Suspense> para a página toda: com vários, o React mostra a saudação primeiro e
  // segura o painel por ~300 ms (para não piscar), e a tela demora mais para ficar pronta.
  return (
    <LarguraTotal>
      <Suspense
        fallback={
          <>
            <Topo
              saudacao={
                <h1 className="text-2xl font-semibold tracking-tight">Olá!</h1>
              }
              selos={<Skeleton className="h-6 w-56 rounded-full" />}
            />
            <Carregando />
          </>
        }
      >
        <Topo saudacao={<Saudacao />} selos={<SelosPlano />} />
        <Painel />
      </Suspense>
    </LarguraTotal>
  );
}

function Topo({
  saudacao,
  selos,
}: {
  saudacao: React.ReactNode;
  selos: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-2">
        {saudacao}
        <p className="text-sm text-muted-foreground">
          Acompanhe seus preços, o caixa e o estoque em um só lugar.
        </p>
        {selos}
      </div>
      <Button render={<Link href="/modulo-precificacao" />}>
        Calcular preço
        <ArrowRight data-icon="inline-end" />
      </Button>
    </div>
  );
}

function Carregando() {
  return (
    <>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-36 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <Skeleton className="h-96 rounded-2xl xl:col-span-2" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
      <Skeleton className="h-96 rounded-2xl" />
    </>
  );
}

async function Painel() {
  await connection(); // dados do negócio: sempre lidos na hora
  const negocioId = await obterNegocioAtualId();
  const d = await carregarDashboard(negocioId);

  const atual = d.meses.at(-1)!;
  const anterior = d.meses.at(-2)!;
  const variacaoReceitas =
    anterior.receitas > 0 ? (atual.receitas - anterior.receitas) / anterior.receitas : null;
  const s = d.estoque.situacoes;
  const repor = s.critico + s.atencao;

  return (
    <>
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Indicador
          icone={Calculator}
          rotulo="Produtos precificados"
          valor={d.produtos.length.toLocaleString("pt-BR")}
          detalhe={
            d.produtosSemPreco
              ? `${d.produtosSemPreco} sem preço calculado`
              : d.produtos.length
                ? "todos com preço calculado"
                : "nenhum produto cadastrado"
          }
        />
        <Indicador
          icone={Wallet}
          rotulo="Saldo em contas"
          valor={d.contas ? formatarMoeda(d.saldo) : "–"}
          detalhe={
            d.contas
              ? `${d.contas} ${d.contas === 1 ? "conta" : "contas"}`
              : "nenhuma conta cadastrada"
          }
        />
        <Indicador
          icone={TrendingUp}
          rotulo="Receitas do mês"
          valor={formatarMoeda(atual.receitas)}
          variacao={variacaoReceitas}
          detalhe={`despesas: ${formatarMoeda(atual.despesas)}`}
        />
        <Indicador
          icone={PackageOpen}
          rotulo="Itens para repor"
          valor={repor.toLocaleString("pt-BR")}
          detalhe={s.critico ? `${s.critico} em estado crítico` : "nenhum crítico"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <GraficoMargens produtos={d.produtos} meta={d.margemMeta} />
        </div>
        <CardMeta produtos={d.produtos} meta={d.margemMeta} />
      </div>

      <GraficoFinanceiro meses={d.meses} />

      <div className="grid gap-6 xl:grid-cols-3">
        <CardEstoque estoque={d.estoque} />
        <UltimosLancamentos recentes={d.recentes} hoje={d.hoje} />
      </div>
    </>
  );
}

// ------------------------------------------------------------------ Estoque

const ORDEM_SITUACOES: Situacao[] = ["adequado", "atencao", "critico", "sem_minimo", "sem_estoque"];

function CardEstoque({ estoque }: { estoque: DadosDashboard["estoque"] }) {
  const total = ORDEM_SITUACOES.reduce((t, k) => t + estoque.situacoes[k], 0);
  const linhas = ORDEM_SITUACOES.filter(
    (k) => estoque.situacoes[k] > 0 || ["adequado", "atencao", "critico"].includes(k),
  );
  const alertas = [
    estoque.lotesVencidos > 0 &&
      `${estoque.lotesVencidos} ${estoque.lotesVencidos === 1 ? "lote vencido" : "lotes vencidos"}`,
    estoque.lotesVencendo > 0 &&
      `${estoque.lotesVencendo} ${estoque.lotesVencendo === 1 ? "lote vence" : "lotes vencem"} em 7 dias`,
  ].filter(Boolean);

  return (
    <section className="flex flex-col gap-5 rounded-2xl border bg-card p-5 sm:p-6">
      <Cabecalho
        titulo="Situação do estoque"
        subtitulo={
          total
            ? `${total} ${total === 1 ? "item" : "itens"} · ${formatarMoeda(estoque.valor)} guardados`
            : "Insumos, preparações e produtos"
        }
      />
      {total === 0 ? (
        <Vazio
          texto="Cadastre seus insumos no estoque para saber o que precisa repor."
          href="/modulo-estoque/insumos"
          acao="Abrir o estoque"
        />
      ) : (
        <>
          <ul className="flex flex-col gap-4">
            {linhas.map((k) => {
              const n = estoque.situacoes[k];
              const fracao = n / total;
              const info = SITUACOES[k];
              return (
                <li key={k}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">{info.rotulo}</span>
                    <span className="tabular-nums">
                      <span className="font-semibold">
                        {`${Math.round(fracao * 100)}%`}
                      </span>
                      <span className="text-muted-foreground">
                        {" · "}
                        {n} {n === 1 ? "item" : "itens"}
                      </span>
                    </span>
                  </div>
                  <div
                    className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
                    role="meter"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(fracao * 100)}
                    aria-label={`${info.rotulo}: ${n} de ${total} itens`}
                  >
                    <div
                      className={cn("h-full rounded-full", info.barra)}
                      style={{ width: `${n ? Math.max(fracao * 100, 2) : 0}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          {alertas.length > 0 && (
            <Link
              href="/modulo-estoque/controle-estoque"
              className="flex items-center gap-2.5 rounded-xl bg-highlight-soft px-3.5 py-3 text-sm text-highlight-foreground transition-opacity hover:opacity-90"
            >
              <TriangleAlert className="size-4 shrink-0" />
              <span className="flex-1">{alertas.join(" · ")}</span>
              <ArrowRight className="size-4 shrink-0" />
            </Link>
          )}
          <Link
            href="/modulo-estoque/lista-de-compras"
            className="mt-auto inline-flex items-center gap-1 self-start text-sm font-medium text-primary hover:underline"
          >
            Ver lista de compras
            <ArrowRight className="size-4" />
          </Link>
        </>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ Lançamentos

const dataCurta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;

function SeloLancamento({ l, hoje }: { l: LancamentoRecente; hoje: string }) {
  const [rotulo, classe] = l.pago
    ? [l.grupo === "recebimentos" ? "Recebido" : "Pago", "bg-success/10 text-success"]
    : l.data < hoje
      ? ["Vencido", "bg-destructive/10 text-destructive"]
      : ["Pendente", "bg-highlight-soft text-highlight-foreground"];
  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium", classe)}>
      {rotulo}
    </span>
  );
}

function UltimosLancamentos({
  recentes,
  hoje,
}: {
  recentes: LancamentoRecente[];
  hoje: string;
}) {
  return (
    <section className="flex min-w-0 flex-col rounded-2xl border bg-card xl:col-span-2">
      <div className="flex items-start justify-between gap-3 p-5 pb-3 sm:px-6">
        <div>
          <h2 className="text-lg font-semibold">Últimos lançamentos</h2>
          <p className="text-sm text-muted-foreground">
            Gastos e recebimentos mais recentes
          </p>
        </div>
        <Link
          href="/modulo-financeiro/gastos-recebimentos"
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium ring-1 ring-foreground/10 transition-colors hover:bg-muted"
        >
          Ver todos
          <ArrowRight className="size-4" />
        </Link>
      </div>
      {recentes.length === 0 ? (
        <div className="flex flex-1 flex-col px-5 pb-6 sm:px-6">
          <Vazio
            texto="Nenhum lançamento ainda. Registre o que entra e o que sai do caixa."
            href="/modulo-financeiro/gastos-recebimentos"
            acao="Lançar agora"
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y text-left text-xs text-muted-foreground">
                <th className="px-5 py-2.5 font-medium sm:px-6">Lançamento</th>
                <th className="hidden px-3 py-2.5 font-medium md:table-cell">Categoria</th>
                <th className="hidden px-3 py-2.5 font-medium sm:table-cell">Data</th>
                <th className="py-2.5 pr-5 pl-3 text-right font-medium sm:pr-3">Valor</th>
                <th className="hidden px-5 py-2.5 font-medium sm:table-cell sm:px-6">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {recentes.map((l) => {
                const grupo = GRUPOS[l.grupo];
                const entra = l.grupo === "recebimentos";
                return (
                  <tr key={l.id}>
                    <td className="px-5 py-3 sm:px-6">
                      <div className="flex items-center gap-3">
                        <span
                          className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                          style={{
                            color: grupo.cor,
                            background: `color-mix(in oklab, ${grupo.cor} 12%, transparent)`,
                          }}
                        >
                          <grupo.icone className="size-4.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="max-w-56 truncate font-medium">
                            {l.descricao || l.categoria}
                          </p>
                          <p className="max-w-56 truncate text-xs text-muted-foreground">
                            {l.pessoa ?? grupo.rotulo}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="hidden px-3 py-3 text-muted-foreground md:table-cell">
                      {l.categoria}
                    </td>
                    <td className="hidden px-3 py-3 text-muted-foreground tabular-nums sm:table-cell">
                      {dataCurta(l.data)}
                    </td>
                    <td
                      className={cn(
                        "py-3 pr-5 pl-3 text-right font-medium whitespace-nowrap tabular-nums sm:pr-3",
                        entra ? "text-success" : "text-foreground",
                      )}
                    >
                      {entra ? "+ " : "− "}
                      {formatarMoeda(l.valor)}
                      {/* No celular a situação fica embaixo do valor. */}
                      <span className="mt-1 block sm:hidden">
                        <SeloLancamento l={l} hoje={hoje} />
                      </span>
                    </td>
                    <td className="hidden px-5 py-3 sm:table-cell sm:px-6">
                      <SeloLancamento l={l} hoje={hoje} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------ Saudação

async function Saudacao() {
  const usuario = await obterUsuarioAtual();
  const primeiro = usuario.name.trim().split(/\s+/)[0];
  return (
    <h1 className="text-2xl font-semibold tracking-tight">
      Olá, {primeiro} <span aria-hidden>👋</span>
    </h1>
  );
}

async function SelosPlano() {
  const negocio = await obterNegocioAtual();
  const a = acessoDo(negocio);
  const ate = a.ate?.toLocaleDateString("pt-BR", {
    timeZone: "America/Sao_Paulo",
  });
  const plano =
    a.situacao === "teste"
      ? "Teste grátis"
      : a.situacao === "isento"
        ? "Acesso liberado"
        : a.situacao === "bloqueado"
          ? "Acesso suspenso"
          : planoPorChave(negocio.plano).nome;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary">
        <Crown className="size-3.5" />
        {plano}
      </span>
      {ate && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1 text-xs font-medium ring-1 ring-border">
          <span
            className={cn(
              "size-1.5 rounded-full",
              a.situacao === "expirado" ? "bg-destructive" : "bg-success",
            )}
          />
          {a.situacao === "expirado" ? "Venceu em" : "Ativo até"} {ate}
        </span>
      )}
      <AvisoBoasVindas />
    </div>
  );
}
