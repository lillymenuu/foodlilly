"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  ChefHat,
  CircleCheck,
  Info,
  PackageCheck,
  Settings2,
  Tag,
  TriangleAlert,
} from "lucide-react";

import { CampoModal, semErro } from "@/components/cadastro";
import { ModalCabecalho } from "@/components/modal-cabecalho";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatarMoeda } from "@/lib/numero-br";

import {
  registrarProducao,
  salvarCadastroEstoque,
  type ResumoProducao,
} from "../_comum/actions";
import { Alternador, CaixaSaldo, CampoData, CampoPosicao, CampoResponsaveis } from "../_comum/campos";
import { CampoQtd, ModalBase, numero, SecaoMinimo, textoQtd } from "../_comum/modais";
import {
  formatarCustoUnitario,
  formatarQtd,
  hojeBr,
  paraUnidades,
  unidadeCurta,
  type ModoMinimo,
  type Posicao,
  type PreparacaoEstoque,
  type Responsavel,
  type UnidadeDigitada,
} from "../_comum/tipos";

const arred3 = (n: number) => Math.round(n * 1000) / 1000;
const LINK_RECEITA = (p: PreparacaoEstoque) => `/modulo-precificacao/receitas/ficha/${p.fichaId}`;

// ------------------------------------------------------------ Registrar produção

export function ModalProducao({
  preparacao: p,
  posicoes,
  responsaveis,
  onPosicaoCriada,
  onFechar,
  onProduzido,
}: {
  preparacao: PreparacaoEstoque;
  posicoes: Posicao[];
  responsaveis: Responsavel[];
  onPosicaoCriada: (p: Posicao) => void;
  onFechar: () => void;
  onProduzido: (r: ResumoProducao) => void;
}) {
  const [unidade, setUnidade] = useState<UnidadeDigitada>("un");
  const [qtd, setQtd] = useState("");
  const [data, setData] = useState<string | null>(null);
  const [pessoas, setPessoas] = useState<string[]>([]);
  const [lote, setLote] = useState("");
  const [validade, setValidade] = useState("");
  const [posicaoId, setPosicaoId] = useState<string | null>(p.cadastro?.posicaoId ?? null);
  const [observacao, setObservacao] = useState("");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvando, iniciar] = useTransition();

  const nDigitado = numero(qtd);
  const unidades = nDigitado ? arred3(paraUnidades(nDigitado, unidade, p.gramasPorUnidade)) : null;
  const g = p.gramasPorUnidade;

  function enviar() {
    if (!unidades || unidades <= 0) return setErros({ quantidade: "Informe a quantidade." });
    iniciar(async () => {
      const r = await registrarProducao({
        fichaId: p.fichaId,
        data: data ?? hojeBr(),
        quantidade: unidades,
        lote: lote.trim() || null,
        validade: validade || null,
        posicaoId,
        responsaveis: pessoas,
        observacao: observacao.trim() || null,
      });
      if (!r.ok) {
        setErros(r.erros ?? {});
        setErroGeral(r.mensagem);
        return;
      }
      if (r.resumo) onProduzido(r.resumo);
    });
  }

  return (
    <ModalBase
      tipo="entrada"
      icone={ChefHat}
      titulo="Registrar produção"
      descricao={p.nome}
      rotuloAcao="Registrar produção"
      iconeAcao={PackageCheck}
      salvando={salvando}
      desabilitado={!unidades}
      erroGeral={erroGeral}
      onFechar={onFechar}
      onEnviar={enviar}
    >
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-muted/60 p-3">
          <p className="text-xs text-muted-foreground">Custo por unidade</p>
          <p className="mt-0.5 font-semibold tabular-nums">{formatarCustoUnitario(p.custoUnitario)}</p>
        </div>
        <div className="rounded-xl bg-success/10 p-3">
          <p className="text-xs text-muted-foreground">Custo da produção</p>
          <p className="mt-0.5 font-semibold text-success tabular-nums">
            {formatarMoeda((unidades ?? 0) * p.custoUnitario)}
          </p>
        </div>
      </div>
      {p.cadastro && p.cadastro.quantidade > 0 && (
        <CaixaSaldo rotulo="Estoque atual" quantidade={p.cadastro.quantidade} unidade="unidade" tom="entrada" />
      )}

      <div className="flex flex-col gap-3 rounded-xl border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-medium">Unidade de produção</p>
            <p className="text-xs text-muted-foreground">
              {g
                ? `1 un. ≈ ${formatarQtd(Math.round(g * 10) / 10)} g (peso total ÷ rendimento da receita)`
                : "Sem peso total na receita: a produção é contada em unidades."}
            </p>
          </div>
          {g && (
            <Alternador
              rotulo="Unidade de produção"
              opcoes={[
                { valor: "un", rotulo: "un." },
                { valor: "g", rotulo: "g" },
                { valor: "kg", rotulo: "kg" },
              ]}
              valor={unidade}
              onValor={(u) => {
                setUnidade(u);
                setQtd("");
              }}
            />
          )}
        </div>
        <CampoQtd
          id="producao-qtd"
          rotulo="Quantidade produzida *"
          valor={qtd}
          onValor={(v) => {
            setQtd(v);
            setErros(semErro("quantidade"));
          }}
          unidade={unidade === "un" ? "un." : unidade}
          erro={erros.quantidade}
        />
        {unidade !== "un" && unidades != null && (
          <p className="-mt-1 text-xs text-muted-foreground">
            Entra no estoque como <strong className="text-foreground">{formatarQtd(unidades)} un.</strong>
          </p>
        )}
      </div>

      <CampoData rotulo="Data da produção" valor={data} onValor={setData} erro={erros.data} />
      <CampoResponsaveis responsaveis={responsaveis} valor={pessoas} onValor={setPessoas} />

      <div className="grid gap-3 sm:grid-cols-2">
        <CampoModal id="producao-lote" rotulo="Lote" erro={erros.lote}>
          <div className="relative">
            <Tag className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="producao-lote"
              value={lote}
              maxLength={40}
              onChange={(e) => setLote(e.target.value)}
              placeholder="Automático"
              className="pl-9"
            />
          </div>
        </CampoModal>
        <CampoModal id="producao-validade" rotulo="Validade" erro={erros.validade}>
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="producao-validade"
              type="date"
              value={validade}
              onChange={(e) => setValidade(e.target.value)}
              className="pl-9"
            />
          </div>
        </CampoModal>
      </div>

      <CampoPosicao
        id="producao-posicao"
        rotulo="Localização"
        descricao="Onde a preparação fica guardada."
        posicoes={posicoes}
        valor={posicaoId}
        onValor={setPosicaoId}
        onCriada={onPosicaoCriada}
        erro={erros.posicaoId}
      />

      <CampoModal id="producao-obs" rotulo="Observações" erro={erros.observacao}>
        <textarea
          id="producao-obs"
          value={observacao}
          maxLength={500}
          rows={2}
          onChange={(e) => setObservacao(e.target.value)}
          placeholder="Ex.: fornada da manhã"
          className="w-full resize-none rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </CampoModal>

      <p className="flex gap-2 rounded-xl bg-primary-soft p-3 text-xs text-foreground">
        <Info className="mt-px size-4 shrink-0 text-primary" />
        {p.insumosNaFicha
          ? "Saem automaticamente, na proporção produzida e do lote mais antigo: os ingredientes e embalagens que estão no Estoque de insumos e as massas e recheios usados na receita, do Estoque de preparações."
          : "Esta receita não tem ingredientes, embalagens nem receitas vinculadas: nada sai do estoque."}
      </p>
    </ModalBase>
  );
}

// ------------------------------------------------------------ Produção registrada

export function ModalProduzido({
  preparacao: p,
  resumo,
  onFechar,
}: {
  preparacao: PreparacaoEstoque;
  resumo: ResumoProducao;
  onFechar: () => void;
}) {
  const faltas = resumo.baixados.filter((b) => b.faltou > 0);
  const nada = !resumo.baixados.length;
  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-md">
        <ModalCabecalho tipo="entrada" icone={CircleCheck} titulo="Produção registrada!" descricao={p.nome} />
        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="rounded-xl bg-success/10 p-4 text-center">
            <p className="text-xs font-semibold tracking-wide text-success uppercase">Produzido</p>
            <p className="text-3xl font-bold tracking-tight tabular-nums">{formatarQtd(resumo.quantidade)}</p>
            <p className="text-xs text-muted-foreground">
              {resumo.quantidade === 1 ? "unidade" : "unidades"} · lote {resumo.lote}
            </p>
          </div>

          {nada ? (
            <p className="flex gap-2 rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">
              <Info className="mt-px size-4 shrink-0" />
              {resumo.foraDoEstoque.length
                ? "Nenhum insumo desta receita está no Estoque de insumos, então nada foi baixado."
                : "Esta receita não tem ingredientes, embalagens nem receitas vinculadas, então nada foi baixado."}
            </p>
          ) : (
            <>
              <ListaBaixados titulo="Saiu do Estoque de preparações" itens={resumo.baixados.filter((b) => b.origem === "preparacao")} />
              <ListaBaixados titulo="Saiu do Estoque de insumos" itens={resumo.baixados.filter((b) => b.origem === "insumo")} />
              {faltas.length > 0 && (
                <p className="flex gap-2 rounded-xl bg-destructive/10 p-3 text-xs text-destructive">
                  <TriangleAlert className="mt-px size-4 shrink-0" />
                  O saldo não cobria toda a receita: saiu só o que havia. Confira o estoque desses
                  itens.
                </p>
              )}
              {resumo.foraDoEstoque.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Fora do Estoque de insumos (nada baixado): {resumo.foraDoEstoque.join(", ")}.
                </p>
              )}
            </>
          )}
          {resumo.semPeso.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Sem peso total, não deu para calcular quanto usar de: {resumo.semPeso.join(", ")}.
              Informe o peso total nessas receitas (ou use-as em unidades na ficha).
            </p>
          )}

          <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-success">
            <CircleCheck className="size-4" />
            Estoque atualizado
          </p>
        </div>
        <div className="sticky bottom-0 z-10 flex border-t bg-muted px-5 py-4 sm:px-6">
          <DialogClose render={<Button type="button" size="lg" className="h-11 flex-1" />}>
            Concluir
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ListaBaixados({ titulo, itens }: { titulo: string; itens: ResumoProducao["baixados"] }) {
  if (!itens.length) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{titulo}</h3>
      <ul className="flex flex-col divide-y rounded-xl border text-sm">
        {itens.map((b) => (
          <li key={b.nome} className="flex items-center justify-between gap-3 px-3 py-2">
            <span className="min-w-0 truncate">{b.nome}</span>
            <span className="shrink-0 text-right tabular-nums">
              −{formatarQtd(b.quantidade)} {unidadeCurta(b.unidade)}
              {b.faltou > 0 && (
                <span className="block text-xs font-semibold text-destructive">
                  faltaram {formatarQtd(b.faltou)} {unidadeCurta(b.unidade)}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ------------------------------------------------------------ Configurar (mínimo e posição)

export function ModalConfigurarPreparacao({
  preparacao: p,
  posicoes,
  onPosicaoCriada,
  onFechar,
  onConcluido,
}: {
  preparacao: PreparacaoEstoque;
  posicoes: Posicao[];
  onPosicaoCriada: (p: Posicao) => void;
  onFechar: () => void;
  onConcluido: (titulo: string, descricao: string) => void;
}) {
  const c = p.cadastro;
  const [posicaoId, setPosicaoId] = useState<string | null>(c?.posicaoId ?? null);
  const [modo, setModo] = useState<ModoMinimo>(c?.minimoModo ?? "manual");
  const [minimo, setMinimo] = useState(textoQtd(c?.minimoManual ?? null));
  const [pedido, setPedido] = useState(textoQtd(c?.pedidoManual ?? null));
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvando, iniciar] = useTransition();

  function enviar() {
    const e: Record<string, string> = {};
    const nMin = numero(minimo);
    const nPed = numero(pedido);
    if (minimo.trim() && nMin == null) e.estoqueMinimo = "Valor inválido.";
    if (pedido.trim() && nPed == null) e.pontoPedido = "Valor inválido.";
    if (modo === "manual" && nMin != null && nPed != null && nPed < nMin)
      e.pontoPedido = "Use um valor maior ou igual ao mínimo.";
    if (Object.keys(e).length) return setErros(e);
    iniciar(async () => {
      const r = await salvarCadastroEstoque({
        fichaId: p.fichaId,
        posicaoId,
        minimoModo: modo,
        estoqueMinimo: modo === "manual" ? nMin : null,
        pontoPedido: modo === "manual" ? nPed : null,
      });
      if (!r.ok) {
        setErros(r.erros ?? {});
        setErroGeral(r.mensagem);
        return;
      }
      onConcluido("Estoque atualizado", p.nome);
    });
  }

  return (
    <ModalBase
      tipo="editar"
      icone={Settings2}
      titulo="Configurar estoque"
      descricao={p.nome}
      rotuloAcao="Salvar alterações"
      salvando={salvando}
      erroGeral={erroGeral}
      onFechar={onFechar}
      onEnviar={enviar}
    >
      <div className="flex gap-3 rounded-xl border border-highlight/40 bg-highlight-soft/60 p-4 text-sm">
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-highlight-strong" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Receita &quot;{p.nome}&quot;</p>
          <p className="text-xs text-muted-foreground">
            {p.categoria} · contada em unidades (rendimento da receita) · custo{" "}
            {formatarCustoUnitario(p.custoUnitario)}/un.
          </p>
          <Link
            href={LINK_RECEITA(p)}
            className="mt-1 inline-flex items-center gap-0.5 text-xs font-semibold text-amber-700 hover:underline"
          >
            Nome, rendimento e ingredientes são alterados na receita
            <ArrowUpRight className="size-3" />
          </Link>
        </div>
      </div>
      <CampoPosicao
        id="preparacao-posicao"
        posicoes={posicoes}
        valor={posicaoId}
        onValor={setPosicaoId}
        onCriada={onPosicaoCriada}
        descricao="Posição padrão das produções (dá para mudar em cada uma)."
        erro={erros.posicaoId}
      />
      <SecaoMinimo
        modo={modo}
        onModo={setModo}
        minimo={minimo}
        onMinimo={setMinimo}
        pedido={pedido}
        onPedido={setPedido}
        erros={erros}
        onErros={setErros}
        unidade="un."
        cadastro={c}
        textoAviso="Quando avisar para produzir de novo."
      />
    </ModalBase>
  );
}
