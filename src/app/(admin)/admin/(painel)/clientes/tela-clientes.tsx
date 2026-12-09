"use client";

import { useLayoutEffect, useMemo, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import {
  BadgeCheck,
  Ban,
  CalendarPlus,
  CircleDollarSign,
  Copy,
  EllipsisVertical,
  LockOpen,
  MessageCircle,
  Search,
  SearchX,
  UserRound,
  Users,
} from "lucide-react";
import { cn } from "cn";

import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { planoPorChave } from "@/config/planos";
import { formatarMoeda } from "@/lib/numero-br";
import { iniciais, normalizar } from "@/lib/texto";

import { definirBloqueio, definirIsento } from "@/app/(admin)/admin/actions";
import { SeloSituacao } from "@/app/(admin)/admin/_componentes/selo-situacao";
import {
  dataCurta,
  dataHora,
  linkWhatsapp,
  SITUACOES,
  telefoneTexto,
  type Cliente,
  type PagamentoAdmin,
  type Situacao,
} from "@/app/(admin)/admin/tipos";
import { ModalDetalhes, ModalPagamento, ModalTeste } from "./modais-cliente";

type Filtro = "todos" | Situacao;
const FILTROS: Filtro[] = ["todos", "teste", "pago", "expirado", "isento", "bloqueado"];

const ORDENS = {
  recentes: "Mais recentes",
  antigos: "Mais antigos",
  nome: "Nome (A–Z)",
  vence: "Vence primeiro",
} as const;
type Ordem = keyof typeof ORDENS;

type Modal =
  | { tipo: "pagamento" | "teste" | "detalhes"; cliente: Cliente }
  | null;

export function TelaClientes({
  clientes,
  pagamentos,
}: {
  clientes: Cliente[];
  pagamentos: PagamentoAdmin[];
}) {
  const params = useSearchParams();
  const buscaUrl = params.get("busca") ?? "";
  const [busca, setBusca] = useState(buscaUrl);
  const [ultimaBuscaUrl, setUltimaBuscaUrl] = useState(buscaUrl);
  // A busca do cabeçalho troca o endereço: atualiza o campo daqui.
  if (buscaUrl !== ultimaBuscaUrl) {
    setUltimaBuscaUrl(buscaUrl);
    setBusca(buscaUrl);
  }
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [ordem, setOrdem] = useState<Ordem>("recentes");
  const [modal, setModal] = useState<Modal>(null);

  // A página fica escondida (não desmontada) ao navegar: fecha o modal ao sair.
  useLayoutEffect(() => () => setModal(null), []);

  const contagem = useMemo(() => {
    const c: Record<Filtro, number> = {
      todos: clientes.length,
      teste: 0,
      pago: 0,
      expirado: 0,
      isento: 0,
      bloqueado: 0,
    };
    for (const x of clientes) c[x.situacao]++;
    return c;
  }, [clientes]);

  const lista = useMemo(() => {
    const t = normalizar(busca);
    const digitos = busca.replace(/\D/g, "");
    const filtrados = clientes.filter(
      (c) =>
        (filtro === "todos" || c.situacao === filtro) &&
        (!t ||
          normalizar(c.nome).includes(t) ||
          normalizar(c.email).includes(t) ||
          normalizar(c.negocioNome ?? "").includes(t) ||
          (digitos.length >= 3 && (c.telefone ?? "").includes(digitos))),
    );
    const vence = (c: Cliente) => (c.ate ? new Date(c.ate).getTime() : Infinity);
    return filtrados.sort((a, b) =>
      ordem === "nome"
        ? a.nome.localeCompare(b.nome, "pt-BR")
        : ordem === "antigos"
          ? a.cadastroEm.localeCompare(b.cadastroEm)
          : ordem === "vence"
            ? vence(a) - vence(b)
            : b.cadastroEm.localeCompare(a.cadastroEm),
    );
  }, [clientes, busca, filtro, ordem]);

  const pagamentosDe = (c: Cliente) =>
    pagamentos.filter((p) => p.negocioId === c.negocioId);

  // Depois de salvar, o `refresh()` traz a lista nova: o modal aberto usa o cliente atualizado.
  const atual = modal
    ? (clientes.find((c) => c.usuarioId === modal.cliente.usuarioId) ?? modal.cliente)
    : null;

  return (
    <>
      <section className="flex flex-col gap-5 rounded-2xl bg-primary p-5 text-primary-foreground sm:p-6">
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
            <Users className="size-6" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Clientes</h1>
            <p className="mt-0.5 max-w-xl text-sm text-primary-foreground/85">
              Quem se cadastrou, a situação do acesso e as ações de liberação.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Buscar cliente</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-primary-foreground/85" />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome, e-mail, negócio ou telefone"
              className="h-11 w-full rounded-lg bg-white/10 pr-3 pl-9 text-sm ring-1 ring-white/15 outline-none placeholder:text-primary-foreground/80 focus-visible:ring-2 focus-visible:ring-highlight"
            />
          </label>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  size="lg"
                  className="h-11 border-white/15 bg-white/10 text-primary-foreground hover:bg-white/20 hover:text-primary-foreground"
                />
              }
            >
              {ORDENS[ordem]}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuRadioGroup value={ordem} onValueChange={(v) => setOrdem(v as Ordem)}>
                {(Object.keys(ORDENS) as Ordem[]).map((o) => (
                  <DropdownMenuRadioItem key={o} value={o} closeOnClick>
                    {ORDENS[o]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div role="radiogroup" aria-label="Filtrar por situação" className="-mb-1 flex gap-2 overflow-x-auto pb-1">
          {FILTROS.map((f) => (
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={filtro === f}
              onClick={() => setFiltro(f)}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-highlight focus-visible:outline-none",
                filtro === f
                  ? "bg-highlight text-highlight-foreground ring-highlight"
                  : "bg-white/10 ring-white/15 hover:bg-white/20",
              )}
            >
              {f === "todos" ? "Todos" : SITUACOES[f].plural}
              <span className="tabular-nums opacity-75">{contagem[f]}</span>
            </button>
          ))}
        </div>
      </section>

      {lista.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-card px-6 py-14 text-center ring-1 ring-foreground/10">
          <span className="flex size-12 items-center justify-center rounded-full bg-highlight-soft text-highlight-foreground">
            {busca ? <SearchX className="size-6" /> : <Users className="size-6" />}
          </span>
          <p className="font-medium">
            {busca ? `Nada encontrado para "${busca}".` : "Nenhum cliente nesta situação."}
          </p>
          {(busca || filtro !== "todos") && (
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                setBusca("");
                setFiltro("todos");
              }}
            >
              Limpar filtros
            </Button>
          )}
        </div>
      ) : (
        <section className="overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10">
          <p className="border-b px-5 py-3 text-sm text-muted-foreground sm:px-6">
            {lista.length === 1 ? "1 cliente" : `${lista.length} clientes`}
          </p>
          {/* Computador: tabela */}
          <table className="hidden w-full text-sm lg:table">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="px-6 py-2.5 font-medium">Cliente</th>
                <th className="px-3 py-2.5 font-medium">Telefone</th>
                <th className="px-3 py-2.5 font-medium">Cadastro</th>
                <th className="px-3 py-2.5 font-medium">Situação</th>
                <th className="px-3 py-2.5 font-medium">Vence em</th>
                <th className="px-3 py-2.5 text-right font-medium">Total pago</th>
                <th className="w-14 px-3 py-2.5">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {lista.map((c) => (
                <tr key={c.usuarioId} className="transition-colors hover:bg-muted/40">
                  <td className="px-6 py-3">
                    <button
                      type="button"
                      onClick={() => setModal({ tipo: "detalhes", cliente: c })}
                      className="flex items-center gap-3 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    >
                      <Avatar nome={c.nome} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium hover:underline">{c.nome}</span>
                        <span className="block truncate text-xs text-muted-foreground">{c.email}</span>
                      </span>
                    </button>
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <Telefone cliente={c} />
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap text-muted-foreground">{dataHora(c.cadastroEm)}</td>
                  <td className="px-3 py-3">
                    <SeloSituacao cliente={c} />
                  </td>
                  <td className="px-3 py-3 whitespace-nowrap text-muted-foreground">
                    <Vencimento cliente={c} />
                  </td>
                  <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                    {c.totalPago ? formatarMoeda(c.totalPago) : "–"}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <MenuAcoes cliente={c} onModal={setModal} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Celular e tablet: cards */}
          <ul className="divide-y lg:hidden">
            {lista.map((c) => (
              <li key={c.usuarioId} className="flex items-start gap-3 px-4 py-4 sm:px-6">
                <Avatar nome={c.nome} />
                <button
                  type="button"
                  onClick={() => setModal({ tipo: "detalhes", cliente: c })}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block truncate font-medium">{c.nome}</span>
                  <span className="block truncate text-xs text-muted-foreground">{c.email}</span>
                  <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
                    <SeloSituacao cliente={c} />
                    <span>Cadastro {dataCurta(c.cadastroEm)}</span>
                    {c.ate && (
                      <span>
                        <Vencimento cliente={c} />
                      </span>
                    )}
                  </span>
                </button>
                <MenuAcoes cliente={c} onModal={setModal} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {modal && atual?.negocioId && modal.tipo === "pagamento" && (
        <ModalPagamento cliente={atual} onFechar={() => setModal(null)} />
      )}
      {modal && atual?.negocioId && modal.tipo === "teste" && (
        <ModalTeste cliente={atual} onFechar={() => setModal(null)} />
      )}
      {modal && atual && modal.tipo === "detalhes" && (
        <ModalDetalhes cliente={atual} pagamentos={pagamentosDe(atual)} onFechar={() => setModal(null)} />
      )}
    </>
  );
}

function Avatar({ nome }: { nome: string }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary">
      {iniciais(nome)}
    </span>
  );
}

function Telefone({ cliente: c }: { cliente: Cliente }) {
  const tel = telefoneTexto(c.telefone, c.pais);
  const zap = linkWhatsapp(c.telefone, c.pais, `Olá, ${c.nome.split(" ")[0]}! Aqui é do foodlilly.`);
  if (!tel) return <span className="text-muted-foreground">–</span>;
  return zap ? (
    <a
      href={zap}
      target="_blank"
      rel="noopener noreferrer"
      title="Abrir no WhatsApp"
      className="inline-flex items-center gap-1.5 rounded text-foreground hover:text-success hover:underline"
    >
      <MessageCircle className="size-3.5 text-success" />
      {tel}
    </a>
  ) : (
    <span>{tel}</span>
  );
}

function Vencimento({ cliente: c }: { cliente: Cliente }) {
  if (c.situacao === "isento") return <>Sem vencimento</>;
  if (c.situacao === "bloqueado") return <>Bloqueado</>;
  if (!c.ate) return <>–</>;
  return (
    <>
      {c.situacao === "expirado" ? "Venceu " : ""}
      {dataCurta(c.ate)}
      {c.situacao === "pago" && ` · ${planoPorChave(c.plano).nome}`}
    </>
  );
}

function MenuAcoes({
  cliente: c,
  onModal,
}: {
  cliente: Cliente;
  onModal: (m: Modal) => void;
}) {
  const [, iniciar] = useTransition();
  const semNegocio = !c.negocioId;

  const marcar = (acao: typeof definirIsento, valor: boolean, titulo: string) =>
    iniciar(async () => {
      const r = await acao({ negocioId: c.negocioId, valor });
      if (r.ok) notificar.sucesso(titulo, `${c.nome}: ${r.mensagem}`);
      else notificar.erro("Não foi possível salvar", r.mensagem);
    });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" aria-label={`Ações de ${c.nome}`} title="Ações" />}
      >
        <EllipsisVertical />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem onClick={() => onModal({ tipo: "detalhes", cliente: c })}>
          <UserRound />
          Ver detalhes
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            void navigator.clipboard.writeText(c.email);
            notificar.info("E-mail copiado", c.email);
          }}
        >
          <Copy />
          Copiar e-mail
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={semNegocio} onClick={() => onModal({ tipo: "pagamento", cliente: c })}>
          <CircleDollarSign />
          Registrar pagamento
        </DropdownMenuItem>
        <DropdownMenuItem disabled={semNegocio} onClick={() => onModal({ tipo: "teste", cliente: c })}>
          <CalendarPlus />
          Estender teste grátis
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={semNegocio}
          onClick={() =>
            c.isento
              ? marcar(definirIsento, false, "Isenção removida")
              : marcar(definirIsento, true, "Cliente isento")
          }
        >
          <BadgeCheck />
          {c.isento ? "Remover isenção" : "Marcar como isento"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {c.bloqueado ? (
          <DropdownMenuItem disabled={semNegocio} onClick={() => marcar(definirBloqueio, false, "Acesso liberado")}>
            <LockOpen />
            Liberar acesso
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            variant="destructive"
            disabled={semNegocio}
            onClick={() =>
              notificar.confirmar({
                id: `bloquear-${c.usuarioId}`,
                mensagem: `Bloquear o acesso de ${c.nome}?`,
                descricao: "O cliente vai para a tela de Assinatura até você liberar. Os dados continuam guardados.",
                confirmar: "Bloquear",
                aoConfirmar: () => marcar(definirBloqueio, true, "Acesso bloqueado"),
              })
            }
          >
            <Ban />
            Bloquear acesso
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
