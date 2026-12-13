"use client";

import { useLayoutEffect, useState } from "react";
import { AtSign, CalendarHeart, MessageCircle, Pencil, Phone, Trash2, Users } from "lucide-react";

import { BannerCadastro, ModalExcluir, VazioCadastro } from "@/components/cadastro";
import { notificar } from "@/components/notificacoes";
import { formatarMoeda } from "@/lib/numero-br";
import { iniciais, normalizar, plural } from "@/lib/texto";

import { Paginacao } from "../../modulo-estoque/_comum/pecas";
import { excluirCliente } from "../_comum/actions";
import { ModalCliente } from "../_comum/modal-cliente";
import { dataBr, linkWhatsapp, proximaData, type Cliente } from "../_comum/tipos";

export type ResumoCliente = { pedidos: number; total: number; ultima: string | null };

const ORDENS = { nome: "Nome", pedidos: "Mais pedidos", valor: "Maior valor", recentes: "Pediu por último", datas: "Próximas datas" };
type Ordem = keyof typeof ORDENS;
const POR_PAGINA = 15;

const telefone = (d: string) =>
  d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : d;

export function TelaClientes({
  clientes,
  resumos,
  hoje,
}: {
  clientes: Cliente[];
  resumos: Record<string, ResumoCliente>;
  hoje: string;
}) {
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = useState<Ordem>("nome");
  const [pagina, setPagina] = useState(1);
  const [modal, setModal] = useState<{ tipo: "novo" } | { tipo: "editar" | "excluir"; c: Cliente } | null>(null);
  useLayoutEffect(() => () => setModal(null), []);

  const proxima = (c: Cliente) =>
    c.datas.map((d) => ({ ...d, ...proximaData(d, hoje) })).sort((a, b) => a.dias - b.dias)[0] ?? null;

  const termo = normalizar(busca.trim());
  const digitos = busca.replace(/\D/g, "");
  const visiveis = clientes
    .filter(
      (c) =>
        !termo ||
        normalizar(`${c.nome} ${c.empresa ?? ""} ${c.instagram ?? ""} ${c.email ?? ""} ${c.sabores.join(" ")}`).includes(termo) ||
        (digitos.length >= 3 && `${c.whatsapp ?? ""} ${c.telefone ?? ""}`.includes(digitos)),
    )
    .sort((a, b) => {
      const ra = resumos[a.id];
      const rb = resumos[b.id];
      if (ordem === "pedidos") return (rb?.pedidos ?? 0) - (ra?.pedidos ?? 0);
      if (ordem === "valor") return (rb?.total ?? 0) - (ra?.total ?? 0);
      if (ordem === "recentes") return (rb?.ultima ?? "").localeCompare(ra?.ultima ?? "");
      if (ordem === "datas") return (proxima(a)?.dias ?? 999) - (proxima(b)?.dias ?? 999);
      return a.nome.localeCompare(b.nome, "pt-BR");
    });
  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  const atual = Math.min(pagina, totalPaginas);
  const daPagina = visiveis.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA);
  const aniversariantes = clientes.filter((c) => (proxima(c)?.dias ?? 99) <= 7).length;

  return (
    <>
      <BannerCadastro
        titulo="Clientes"
        descricao="Contatos, preferências e datas importantes de quem compra de você."
        icone={Users}
        resumo={[
          { texto: plural(clientes.length, "cliente", "clientes") },
          ...(aniversariantes ? [{ texto: `${aniversariantes} com data nos próximos 7 dias`, icone: CalendarHeart }] : []),
        ]}
        busca={busca}
        onBusca={(b) => (setBusca(b), setPagina(1))}
        placeholderBusca="Buscar por nome, telefone, Instagram..."
        ordens={ORDENS}
        ordem={ordem}
        onOrdem={(o) => (setOrdem(o), setPagina(1))}
        onNovo={() => setModal({ tipo: "novo" })}
      />

      {visiveis.length ? (
        <>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {daPagina.map((c) => {
              const r = resumos[c.id];
              const p = proxima(c);
              const zap = linkWhatsapp(c.whatsapp, `Olá, ${c.nome.split(" ")[0]}!`);
              return (
                <li key={c.id} className="flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary">
                      {iniciais(c.nome)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{c.nome}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {[c.empresa, c.whatsapp && telefone(c.whatsapp)].filter(Boolean).join(" · ") || "Sem contato"}
                      </p>
                    </div>
                    <div className="flex shrink-0">
                      <button type="button" aria-label={`Editar ${c.nome}`} onClick={() => setModal({ tipo: "editar", c })} className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
                        <Pencil className="size-4" />
                      </button>
                      <button type="button" aria-label={`Excluir ${c.nome}`} onClick={() => setModal({ tipo: "excluir", c })} className="flex size-8 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>

                  <dl className="grid grid-cols-3 gap-2 rounded-xl bg-muted/60 p-2.5 text-center">
                    <div>
                      <dt className="text-[11px] text-muted-foreground">Pedidos</dt>
                      <dd className="font-semibold tabular-nums">{r?.pedidos ?? 0}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-muted-foreground">Total</dt>
                      <dd className="truncate font-semibold tabular-nums">{formatarMoeda(r?.total ?? 0)}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-muted-foreground">Último</dt>
                      <dd className="font-semibold tabular-nums">{r?.ultima ? dataBr(r.ultima).slice(0, 5) : "–"}</dd>
                    </div>
                  </dl>

                  {(c.sabores.length > 0 || c.restricoes.length > 0) && (
                    <ul className="flex flex-wrap gap-1">
                      {c.sabores.map((s) => (
                        <li key={s} className="rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary">
                          {s}
                        </li>
                      ))}
                      {c.restricoes.map((s) => (
                        <li key={s} className="rounded-full bg-highlight-soft px-2 py-0.5 text-[11px] font-medium text-highlight-foreground">
                          {s}
                        </li>
                      ))}
                    </ul>
                  )}

                  {p && (
                    <p className="flex items-center gap-2 text-xs">
                      <CalendarHeart className="size-4 shrink-0 text-highlight-strong" />
                      <span className="truncate">
                        {p.descricao}: {String(p.dia).padStart(2, "0")}/{String(p.mes).padStart(2, "0")}
                        {p.idade ? ` (${p.idade} anos)` : ""}
                      </span>
                      <span className={p.dias <= 7 ? "ml-auto shrink-0 font-semibold text-highlight-strong" : "ml-auto shrink-0 text-muted-foreground"}>
                        {p.dias === 0 ? "hoje" : p.dias === 1 ? "amanhã" : `em ${p.dias} dias`}
                      </span>
                    </p>
                  )}

                  <div className="mt-auto flex flex-wrap gap-1 border-t pt-2 text-sm">
                    {zap && (
                      <a href={zap} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                        <MessageCircle className="size-4" />
                        WhatsApp
                      </a>
                    )}
                    {c.instagram && (
                      <a href={`https://instagram.com/${c.instagram}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                        <AtSign className="size-4" />
                        {c.instagram}
                      </a>
                    )}
                    {c.telefone && (
                      <a href={`tel:${c.telefone}`} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                        <Phone className="size-4" />
                        Ligar
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {totalPaginas > 1 && (
            <Paginacao
              pagina={atual}
              total={totalPaginas}
              inicio={(atual - 1) * POR_PAGINA + 1}
              fim={Math.min(atual * POR_PAGINA, visiveis.length)}
              itens={visiveis.length}
              onPagina={(n) => {
                setPagina(n);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}
        </>
      ) : (
        <VazioCadastro
          icone={Users}
          busca={busca.trim() ? busca : undefined}
          textoVazio="Nenhum cliente cadastrado"
          dicaVazia="Cadastre seus clientes com o WhatsApp, as preferências e as datas importantes."
          rotuloNovo="Novo cliente"
          onLimpar={() => setBusca("")}
          onNovo={() => setModal({ tipo: "novo" })}
        />
      )}

      {(modal?.tipo === "novo" || modal?.tipo === "editar") && (
        <ModalCliente
          cliente={modal.tipo === "editar" ? modal.c : undefined}
          onFechar={() => setModal(null)}
          onSalvo={(_, nome) => {
            notificar.sucesso(modal.tipo === "editar" ? "Cliente atualizado" : "Cliente cadastrado", nome);
            setModal(null);
          }}
        />
      )}
      {modal?.tipo === "excluir" && (
        <ModalExcluir
          item="cliente"
          nome={modal.c.nome}
          consequencia="As encomendas dele continuam, com o nome guardado no pedido."
          detalhes={[
            { rotulo: "Pedidos", valor: String(resumos[modal.c.id]?.pedidos ?? 0) },
            { rotulo: "Total", valor: formatarMoeda(resumos[modal.c.id]?.total ?? 0) },
          ]}
          excluir={() => excluirCliente(modal.c.id)}
          onFechar={() => setModal(null)}
          onConcluido={(t, d) => {
            setModal(null);
            notificar.sucesso(t, d);
          }}
        />
      )}
    </>
  );
}
