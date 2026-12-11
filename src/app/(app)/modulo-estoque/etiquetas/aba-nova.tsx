"use client";

import { useLayoutEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  CircleAlert,
  Eye,
  Lightbulb,
  LoaderCircle,
  MapPin,
  Minus,
  Package,
  PenLine,
  Plus,
  Printer,
  Refrigerator,
  Search,
  Snowflake,
  Sun,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";

import { CampoDataHora } from "@/components/campo-data";
import { CampoModal } from "@/components/cadastro";
import { SelectNativo } from "@/components/cadastro/select-nativo";
import { ModalCabecalho } from "@/components/modal-cabecalho";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  CONSERVACAO,
  dataCurta,
  dataHoraCurta,
  deDataHoraLocal,
  horaCurta,
  ORDEM_CONSERVACAO,
  paraDataHoraLocal,
  somarHoras,
  textoPrazo,
  type Conservacao,
} from "@/lib/etiquetas";
import { normalizar, plural } from "@/lib/texto";

import { caminhoRastreio, semPrazo, type DadosEtiquetas, type ProdutoEtiqueta } from "./tipos";
import { COPIAS_MAX, desenhoDoItem, emLinhas, larguraBobina, totalEtiquetas, type ItemFila } from "./fila";
import { PreviaEtiqueta } from "./previa";

type Modo = "produto" | "avulsa" | "tag";
type ModoValidade = "padrao" | "prazo" | "data";

export const ICONE_CONSERVACAO: Record<Conservacao, LucideIcon> = {
  ambiente: Sun,
  resfriado: Refrigerator,
  congelado: Snowflake,
};

// QR de exemplo na prévia (mesmo tamanho do endereço real).
const QR_EXEMPLO = `https://foodlilly.app${caminhoRastreio("00000000-0000-4000-8000-000000000000")}`;
const OUTRA_POSICAO = "__outra__";

const inteiro = (t: string) => {
  const n = Number(t.replace(/\D/g, ""));
  return Number.isFinite(n) ? n : 0;
};

export function AbaNova({
  dados,
  fila,
  setFila,
  imprimindo,
  onImprimir,
  pedidoProduto,
  onVerProdutos,
  onVerConfig,
}: {
  dados: DadosEtiquetas;
  fila: ItemFila[];
  setFila: React.Dispatch<React.SetStateAction<ItemFila[]>>;
  imprimindo: boolean;
  onImprimir: () => void;
  pedidoProduto: { id: string; vez: number } | null;
  onVerProdutos: () => void;
  onVerConfig: () => void;
}) {
  const { produtos, posicoes, responsaveis, config } = dados;
  const [modo, setModo] = useState<Modo>("produto");
  const [produtoId, setProdutoId] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [nomeAvulso, setNomeAvulso] = useState("");
  const [posicao, setPosicao] = useState(posicoes[0]?.id ?? OUTRA_POSICAO);
  const [textoTag, setTextoTag] = useState("");
  const [conservacao, setConservacao] = useState<Conservacao>("resfriado");
  const [manipulado, setManipulado] = useState(() => paraDataHoraLocal(new Date()));
  const [responsavel, setResponsavel] = useState(responsaveis[0] ?? "");
  const [modoValidade, setModoValidade] = useState<ModoValidade>("prazo");
  const [dias, setDias] = useState("3");
  const [horas, setHoras] = useState("0");
  const [dataValidade, setDataValidade] = useState("");
  const [lote, setLote] = useState("");
  const [quantidade, setQuantidade] = useState("");
  const [instrucao, setInstrucao] = useState<string | null>(null);
  const [copias, setCopias] = useState(1);
  const [verPrevia, setVerPrevia] = useState(false);
  const [pedidoVisto, setPedidoVisto] = useState(pedidoProduto);

  // Modal fecha quando a página fica escondida (o Next guarda a tela).
  useLayoutEffect(() => () => setVerPrevia(false), []);

  const produto = produtos.find((p) => p.id === produtoId) ?? null;

  function escolherProduto(p: ProdutoEtiqueta) {
    setProdutoId(p.id);
    setConservacao(p.conservacao);
    setModoValidade(p.prazos[p.conservacao] != null ? "padrao" : "prazo");
    setInstrucao(null);
  }

  // "Imprimir" vindo da aba Produtos: seleciona o produto.
  if (pedidoProduto !== pedidoVisto) {
    setPedidoVisto(pedidoProduto);
    const p = pedidoProduto && produtos.find((x) => x.id === pedidoProduto.id);
    if (p) {
      setModo("produto");
      escolherProduto(p);
      setBusca("");
    }
  }

  const encontrados = useMemo(() => {
    const termo = normalizar(busca);
    return termo ? produtos.filter((p) => normalizar(p.nome).includes(termo)) : produtos;
  }, [busca, produtos]);

  // ------------------------------------------------ Rascunho da etiqueta
  const prazoPadrao = modo === "produto" && produto ? produto.prazos[conservacao] : null;
  const manipuladoEm = deDataHoraLocal(manipulado);
  let validadeEm: Date | null = null;
  if (manipuladoEm) {
    if (modoValidade === "padrao") validadeEm = prazoPadrao != null ? somarHoras(manipuladoEm, prazoPadrao) : null;
    else if (modoValidade === "prazo") {
      const total = inteiro(dias) * 24 + inteiro(horas);
      validadeEm = total > 0 ? somarHoras(manipuladoEm, total) : null;
    } else validadeEm = deDataHoraLocal(dataValidade);
  }
  const instrucaoPadrao = (modo === "produto" && produto?.instrucao) || CONSERVACAO[conservacao].instrucao;
  const instrucaoFinal = (instrucao ?? instrucaoPadrao).trim() || null;
  const nomeTag =
    posicao === OUTRA_POSICAO ? textoTag.trim() : (posicoes.find((p) => p.id === posicao)?.nome ?? "");
  const nome = modo === "produto" ? (produto?.nome ?? "") : modo === "avulsa" ? nomeAvulso.trim() : nomeTag;

  let problema: string | null = null;
  if (!nome)
    problema =
      modo === "produto" ? "Escolha um produto." : modo === "avulsa" ? "Informe o nome do produto." : "Escolha a posição.";
  else if (modo !== "tag") {
    if (!manipuladoEm) problema = "Informe quando foi manipulado.";
    else if (modoValidade === "padrao" && prazoPadrao == null)
      problema = `Este produto não tem prazo para ${CONSERVACAO[conservacao].rotulo.toLowerCase()}.`;
    else if (!validadeEm) problema = modoValidade === "data" ? "Informe a data de validade." : "Informe o prazo.";
    else if (validadeEm <= manipuladoEm) problema = "A validade deve ser depois da manipulação.";
    else if (!responsavel) problema = "Escolha o responsável.";
  }

  const rascunho: ItemFila = {
    chave: "rascunho",
    tipo: modo === "tag" ? "tag" : "validade",
    produtoId: modo === "produto" ? produtoId : null,
    emitidaId: null,
    nome: nome || (modo === "tag" ? "Posição" : "Nome do produto"),
    conservacao,
    manipuladoEm: (manipuladoEm ?? new Date(0)).toISOString(),
    validadeEm: (validadeEm ?? manipuladoEm ?? new Date(0)).toISOString(),
    responsavel: responsavel || "—",
    lote: config.campos.lote ? lote.trim() || null : null,
    quantidade: config.campos.lote ? quantidade.trim() || null : null,
    instrucao: config.campos.instrucao ? instrucaoFinal : null,
    copias,
  };
  const desenho = desenhoDoItem(rascunho, config, config.campos.qr ? QR_EXEMPLO : null);

  function adicionar() {
    if (problema) {
      notificar.erro("Confira a etiqueta", problema);
      return;
    }
    setFila((atual) => [...atual, { ...rascunho, chave: crypto.randomUUID() }]);
    notificar.sucesso("Adicionada à fila", `${plural(copias, "etiqueta", "etiquetas")} de ${nome}`);
    setCopias(1);
  }

  const semPrazoN = produtos.filter(semPrazo).length;
  const total = totalEtiquetas(fila);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="flex min-w-0 flex-col gap-5">
        {/* 1. O quê */}
        <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
          <Passo n={1} titulo="O que vai na etiqueta" />
          <div role="radiogroup" aria-label="Tipo de etiqueta" className="grid grid-cols-3 gap-2">
            {(
              [
                ["produto", "Produto cadastrado", Package],
                ["avulsa", "Etiqueta avulsa", PenLine],
                ["tag", "TAG estoque", MapPin],
              ] as const
            ).map(([valor, rotulo, Icone]) => (
              <button
                key={valor}
                type="button"
                role="radio"
                aria-checked={modo === valor}
                onClick={() => {
                  setModo(valor);
                  if (valor !== "produto" && modoValidade === "padrao") setModoValidade("prazo");
                }}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border p-2 text-center text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:text-sm",
                  modo === valor
                    ? "border-primary bg-primary-soft text-primary ring-1 ring-primary"
                    : "text-muted-foreground hover:bg-muted/60",
                )}
              >
                <Icone className="size-5" />
                {rotulo}
              </button>
            ))}
          </div>

          {modo === "produto" &&
            (produtos.length ? (
              <div className="flex flex-col gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar produto..."
                    aria-label="Buscar produto"
                    className="h-10 pl-9"
                  />
                </div>
                <ul
                  role="listbox"
                  aria-label="Produtos"
                  className="flex max-h-64 flex-col gap-1 overflow-y-auto rounded-xl border p-1"
                >
                  {encontrados.map((p) => {
                    const Icone = ICONE_CONSERVACAO[p.conservacao];
                    const prazo = p.prazos[p.conservacao];
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={produtoId === p.id}
                          onClick={() => escolherProduto(p)}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                            produtoId === p.id ? "bg-primary-soft text-primary" : "hover:bg-muted/60",
                          )}
                        >
                          <Icone className="size-4 shrink-0" />
                          <span className="min-w-0 flex-1 truncate font-medium">{p.nome}</span>
                          {prazo != null ? (
                            <span className="shrink-0 text-xs text-muted-foreground">{textoPrazo(prazo)}</span>
                          ) : (
                            <span className="shrink-0 rounded-full bg-highlight-soft px-2 py-0.5 text-xs font-medium text-highlight-foreground">
                              sem prazo
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                  {!encontrados.length && (
                    <li className="px-3 py-6 text-center text-sm text-muted-foreground">Nenhum produto encontrado.</li>
                  )}
                </ul>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-4 py-8 text-center">
                <Package className="size-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Nenhum produto cadastrado ainda. Traga as fichas do Precificar ou cadastre na aba Produtos.
                </p>
                <Button variant="outline" onClick={onVerProdutos}>
                  Ir para Produtos
                </Button>
              </div>
            ))}

          {modo === "avulsa" && (
            <CampoModal id="et-nome" rotulo="Nome do produto" descricao="Para algo que não está cadastrado.">
              <Input
                id="et-nome"
                value={nomeAvulso}
                onChange={(e) => setNomeAvulso(e.target.value)}
                placeholder="Ex.: Molho de tomate"
                maxLength={120}
                className="h-10"
              />
            </CampoModal>
          )}

          {modo === "tag" && (
            <div className="flex flex-col gap-3">
              <CampoModal
                id="et-posicao"
                rotulo="Posição do estoque"
                descricao="O nome sai grande, para identificar prateleiras, caixas e geladeiras. Não vai para o histórico."
              >
                <SelectNativo id="et-posicao" value={posicao} onChange={(e) => setPosicao(e.target.value)}>
                  {posicoes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
                  <option value={OUTRA_POSICAO}>Outro texto...</option>
                </SelectNativo>
              </CampoModal>
              {posicao === OUTRA_POSICAO && (
                <Input
                  value={textoTag}
                  onChange={(e) => setTextoTag(e.target.value)}
                  placeholder="Ex.: Freezer 2"
                  aria-label="Texto da TAG"
                  maxLength={60}
                  className="h-10"
                />
              )}
            </div>
          )}
        </section>

        {/* 2. Conservação e validade */}
        {modo !== "tag" && (
          <section className="flex flex-col gap-5 rounded-2xl border bg-card p-5 sm:p-6">
            <Passo n={2} titulo="Conservação e validade" />
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Conservação</span>
              <div role="radiogroup" aria-label="Conservação" className="grid grid-cols-3 gap-2">
                {ORDEM_CONSERVACAO.map((c) => {
                  const Icone = ICONE_CONSERVACAO[c];
                  return (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={conservacao === c}
                      onClick={() => {
                        setConservacao(c);
                        if (instrucao === CONSERVACAO[conservacao].instrucao) setInstrucao(null);
                      }}
                      className={cn(
                        "flex min-h-10 flex-col items-center justify-center gap-0.5 rounded-lg border py-1.5 text-xs font-medium sm:flex-row sm:gap-1.5 sm:text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                        conservacao === c
                          ? "border-primary bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:bg-muted/60",
                      )}
                    >
                      <Icone className="size-4" />
                      {CONSERVACAO[c].rotulo}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Data + hora + "Agora" precisam de mais espaço que o Responsável. */}
            <div className="grid gap-4 sm:grid-cols-[3fr_2fr]">
              <CampoModal id="et-manipulado" rotulo="Manipulado em">
                <div className="flex gap-2">
                  <CampoDataHora
                    id="et-manipulado"
                    value={manipulado}
                    onChange={(e) => setManipulado(e.target.value)}
                    className="h-10 min-w-0 flex-1"
                    suppressHydrationWarning
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10"
                    onClick={() => setManipulado(paraDataHoraLocal(new Date()))}
                  >
                    Agora
                  </Button>
                </div>
              </CampoModal>
              <CampoModal id="et-resp" rotulo="Responsável">
                <SelectNativo id="et-resp" value={responsavel} onChange={(e) => setResponsavel(e.target.value)}>
                  {responsaveis.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </SelectNativo>
              </CampoModal>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Validade</span>
              <div role="radiogroup" aria-label="Como definir a validade" className="grid gap-2 sm:grid-cols-3">
                {(
                  [
                    [
                      "padrao",
                      "Padrão do produto",
                      modo !== "produto"
                        ? "Só para produto cadastrado"
                        : prazoPadrao != null
                          ? textoPrazo(prazoPadrao)
                          : produto
                            ? "Sem prazo cadastrado"
                            : "Escolha o produto",
                    ],
                    ["prazo", "Por prazo", "Dias e horas"],
                    ["data", "Por data", "Dia e hora exatos"],
                  ] as const
                ).map(([valor, rotulo, dica]) => {
                  const bloqueado = valor === "padrao" && modo !== "produto";
                  return (
                    <button
                      key={valor}
                      type="button"
                      role="radio"
                      aria-checked={modoValidade === valor}
                      disabled={bloqueado}
                      onClick={() => setModoValidade(valor)}
                      className={cn(
                        "flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50",
                        modoValidade === valor
                          ? "border-primary bg-primary-soft ring-1 ring-primary"
                          : "hover:bg-muted/60",
                      )}
                    >
                      <span className={cn("text-sm font-semibold", modoValidade === valor && "text-primary")}>
                        {rotulo}
                      </span>
                      <span className="text-xs text-muted-foreground">{dica}</span>
                    </button>
                  );
                })}
              </div>

              {modoValidade === "padrao" && produto && prazoPadrao == null && (
                <p className="flex items-start gap-2 rounded-lg bg-highlight-soft px-3 py-2 text-xs text-highlight-foreground">
                  <CircleAlert className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    {produto.nome} não tem prazo para {CONSERVACAO[conservacao].rotulo.toLowerCase()}. Use &quot;Por
                    prazo&quot; ou{" "}
                    <button type="button" className="font-semibold underline" onClick={onVerProdutos}>
                      cadastre o prazo
                    </button>
                    .
                  </span>
                </p>
              )}
              {modoValidade === "prazo" && (
                <div className="flex items-end gap-2">
                  <CampoModal id="et-dias" rotulo="Dias">
                    <Input
                      id="et-dias"
                      inputMode="numeric"
                      value={dias}
                      onChange={(e) => setDias(e.target.value.replace(/\D/g, "").slice(0, 3))}
                      className="h-10 w-24"
                    />
                  </CampoModal>
                  <CampoModal id="et-horas" rotulo="Horas">
                    <Input
                      id="et-horas"
                      inputMode="numeric"
                      value={horas}
                      onChange={(e) => setHoras(e.target.value.replace(/\D/g, "").slice(0, 2))}
                      className="h-10 w-24"
                    />
                  </CampoModal>
                </div>
              )}
              {modoValidade === "data" && (
                <CampoDataHora
                  aria-label="Data de validade"
                  value={dataValidade}
                  onChange={(e) => setDataValidade(e.target.value)}
                  className="h-10 sm:w-64"
                />
              )}
              {validadeEm && manipuladoEm && validadeEm > manipuladoEm && (
                <p className="flex items-center gap-2 text-sm">
                  <CalendarClock className="size-4 text-primary" />
                  Vence em <strong>{dataCurta(validadeEm)}</strong> às <strong>{horaCurta(validadeEm)}</strong>
                </p>
              )}
            </div>

            {(config.campos.lote || config.campos.instrucao) && (
              <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
                {config.campos.lote && (
                  <>
                    <CampoModal id="et-lote" rotulo="Lote (opcional)">
                      <Input
                        id="et-lote"
                        value={lote}
                        onChange={(e) => setLote(e.target.value)}
                        maxLength={40}
                        className="h-10"
                      />
                    </CampoModal>
                    <CampoModal id="et-qtd" rotulo="Quantidade (opcional)">
                      <Input
                        id="et-qtd"
                        value={quantidade}
                        onChange={(e) => setQuantidade(e.target.value)}
                        placeholder="Ex.: 2 kg"
                        maxLength={40}
                        className="h-10"
                      />
                    </CampoModal>
                  </>
                )}
                {config.campos.instrucao && (
                  <div className="sm:col-span-2">
                    <CampoModal id="et-instrucao" rotulo="Instrução de conservação">
                      <Input
                        id="et-instrucao"
                        value={instrucao ?? instrucaoPadrao}
                        onChange={(e) => setInstrucao(e.target.value)}
                        maxLength={160}
                        className="h-10"
                      />
                    </CampoModal>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Quantidade */}
        <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-center gap-4">
            <Passo n={modo === "tag" ? 2 : 3} titulo="Quantidade" />
            <Contador valor={copias} onValor={setCopias} rotulo="Quantidade de etiquetas" />
          </div>
          <Button variant="highlight" size="lg" className="h-11" onClick={adicionar}>
            <Plus data-icon="inline-start" />
            Adicionar à fila
          </Button>
        </section>
      </div>

      {/* Coluna da direita: prévia e fila */}
      <div className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-4 lg:self-start">
        <section className="flex flex-col gap-3 rounded-2xl border bg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Prévia</h2>
            <button
              type="button"
              onClick={onVerConfig}
              className="text-xs font-medium text-primary hover:underline"
              title="Alterar o tamanho em Configurações"
            >
              {config.largura} × {config.altura} mm
            </button>
          </div>
          <div className="flex justify-center rounded-xl bg-muted p-4">
            <div style={{ width: `${Math.min(100, (config.largura / config.altura) * 62)}%` }}>
              <PreviaEtiqueta desenho={desenho} largura={config.largura} altura={config.altura} />
            </div>
          </div>
          {problema ? (
            <p className="text-xs text-muted-foreground">{problema}</p>
          ) : (
            desenho.omitidos.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Não coube nesta etiqueta: {desenho.omitidos.join(", ").toLowerCase()}. Use um papel maior ou tire
                campos em Configurações.
              </p>
            )
          )}
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border bg-card p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Fila de impressão</h2>
            {fila.length > 0 && (
              <button
                type="button"
                className="text-xs font-medium text-muted-foreground hover:text-destructive"
                onClick={() =>
                  notificar.confirmar({
                    id: "limpar-fila",
                    mensagem: "Limpar a fila de impressão?",
                    confirmar: "Limpar",
                    aoConfirmar: () => setFila([]),
                  })
                }
              >
                Limpar
              </button>
            )}
          </div>
          {fila.length ? (
            <ul className="flex max-h-80 flex-col divide-y overflow-y-auto">
              {fila.map((i) => (
                <li key={i.chave} className="flex items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{i.nome}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {i.tipo === "tag"
                        ? "TAG de estoque"
                        : `Vence ${dataHoraCurta(new Date(i.validadeEm))}${i.emitidaId ? " · reimpressão" : ""}`}
                    </p>
                  </div>
                  <Contador
                    pequeno
                    valor={i.copias}
                    rotulo={`Cópias de ${i.nome}`}
                    onValor={(v) => setFila((a) => a.map((x) => (x.chave === i.chave ? { ...x, copias: v } : x)))}
                  />
                  <button
                    type="button"
                    aria-label={`Tirar ${i.nome} da fila`}
                    onClick={() => setFila((a) => a.filter((x) => x.chave !== i.chave))}
                    className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive"
                  >
                    <X className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
              Monte a etiqueta e toque em &quot;Adicionar à fila&quot;.
            </p>
          )}
          <Button size="lg" className="h-11" disabled={!fila.length || imprimindo} onClick={onImprimir}>
            {imprimindo ? (
              <LoaderCircle className="animate-spin" data-icon="inline-start" />
            ) : (
              <Printer data-icon="inline-start" />
            )}
            {imprimindo
              ? "Preparando..."
              : fila.length
                ? `Imprimir agora (${total})`
                : "Imprimir agora"}
          </Button>
          <Button variant="outline" className="h-10" disabled={!fila.length} onClick={() => setVerPrevia(true)}>
            <Eye data-icon="inline-start" />
            Ver prévia da impressão
          </Button>
        </section>

        {semPrazoN > 0 && (
          <section className="flex gap-3 rounded-2xl border border-highlight/40 bg-highlight-soft/50 p-4 text-sm">
            <Lightbulb className="mt-0.5 size-5 shrink-0 text-highlight" />
            <p>
              <strong>{plural(semPrazoN, "produto está", "produtos estão")}</strong> sem validade padrão. Cadastre os
              prazos uma vez e a validade sai sozinha.{" "}
              <button type="button" className="font-semibold text-primary hover:underline" onClick={onVerProdutos}>
                Configurar
              </button>
            </p>
          </section>
        )}
      </div>

      {verPrevia && <ModalPrevia fila={fila} dados={dados} onFechar={() => setVerPrevia(false)} />}
    </div>
  );
}

function Passo({ n, titulo }: { n: number; titulo: string }) {
  return (
    <h2 className="flex items-center gap-2 font-semibold">
      <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">
        {n}
      </span>
      {titulo}
    </h2>
  );
}

export function Contador({
  valor,
  onValor,
  rotulo,
  pequeno,
}: {
  valor: number;
  onValor: (v: number) => void;
  rotulo: string;
  pequeno?: boolean;
}) {
  const botao = cn(
    "flex items-center justify-center rounded-lg border bg-card transition-colors hover:bg-muted disabled:opacity-40",
    pequeno ? "size-7" : "size-10",
  );
  return (
    <div className="flex items-center gap-1" role="group" aria-label={rotulo}>
      <button type="button" className={botao} aria-label="Menos" disabled={valor <= 1} onClick={() => onValor(valor - 1)}>
        <Minus className="size-4" />
      </button>
      <input
        inputMode="numeric"
        aria-label={rotulo}
        value={valor}
        onChange={(e) => onValor(Math.min(COPIAS_MAX, Math.max(1, inteiro(e.target.value) || 1)))}
        className={cn(
          "rounded-lg border bg-muted/60 text-center font-semibold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring",
          pequeno ? "h-7 w-10 text-sm" : "h-10 w-14",
        )}
      />
      <button
        type="button"
        className={botao}
        aria-label="Mais"
        disabled={valor >= COPIAS_MAX}
        onClick={() => onValor(valor + 1)}
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

/** Todas as etiquetas da fila, linha a linha da bobina, como vão sair. */
function ModalPrevia({ fila, dados, onFechar }: { fila: ItemFila[]; dados: DadosEtiquetas; onFechar: () => void }) {
  const { config } = dados;
  const etiquetas = fila.flatMap((i) => {
    const qr = config.campos.qr ? (i.emitidaId ? `https://foodlilly.app${caminhoRastreio(i.emitidaId)}` : QR_EXEMPLO) : null;
    const d = desenhoDoItem(i, config, qr);
    return Array.from({ length: i.copias }, (_, n) => ({ chave: `${i.chave}-${n}`, d, nome: i.nome }));
  });
  const linhas = emLinhas(etiquetas, config.colunas);
  const largura = larguraBobina(config);
  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <ModalCabecalho
          tipo="editar"
          icone={Eye}
          titulo="Prévia da impressão"
          descricao={`${plural(etiquetas.length, "etiqueta", "etiquetas")} em ${plural(linhas.length, "linha", "linhas")} da bobina de ${largura} mm.`}
        />
        <div className="flex max-h-[60dvh] flex-col items-center gap-3 overflow-y-auto bg-muted p-5">
          {linhas.map((linha, n) => (
            <div
              key={n}
              className="flex w-full"
              style={{
                maxWidth: `${Math.min(36, (largura / config.altura) * 9)}rem`,
                gap: `${(config.vaoColunas / largura) * 100}%`,
              }}
            >
              {linha.map((e) => (
                <div key={e.chave} style={{ width: `${(config.largura / largura) * 100}%` }}>
                  <PreviaEtiqueta desenho={e.d} largura={config.largura} altura={config.altura} rotulo={e.nome} />
                </div>
              ))}
            </div>
          ))}
        </div>
        <p className="border-t px-5 py-3 text-xs text-muted-foreground">
          O QR de cada etiqueta só é gerado ao imprimir (ele abre os dados da etiqueta no sistema).
        </p>
        <div className="flex border-t bg-muted px-5 py-4">
          <DialogClose render={<Button type="button" variant="outline" size="lg" className="h-11 flex-1" />}>
            Fechar
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
