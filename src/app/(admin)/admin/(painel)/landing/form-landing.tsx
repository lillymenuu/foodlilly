"use client";

import { useState, useTransition } from "react";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  LoaderCircle,
  PanelsTopLeft,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { cn } from "cn";

import { CampoModal } from "@/components/cadastro";
import { Aviso } from "@/components/formulario";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  esquemaLanding,
  LANDING_PADRAO,
  LIMITES_LANDING,
  type ConteudoLanding,
  type Par,
} from "@/config/landing";

import { restaurarLanding, salvarLanding } from "./actions";

type Secao = keyof ConteudoLanding;

const SECOES: { chave: Secao; titulo: string; descricao: string }[] = [
  { chave: "topo", titulo: "Topo", descricao: "A primeira coisa que o visitante vê, sobre o fundo azul." },
  { chave: "custo", titulo: "Lucro de verdade", descricao: "Comparação da conta de cabeça com a conta completa (os números do exemplo são fixos)." },
  { chave: "passos", titulo: "Como funciona", descricao: "Os 3 passos; o terceiro tem o simulador de preço." },
  { chave: "recursos", titulo: "Recursos", descricao: "Cards dos recursos, faixa \"Em breve\" e os 3 diferenciais." },
  { chave: "planos", titulo: "Planos", descricao: "Linha do tempo do teste grátis e o botão dos cartões de planos (preços vêm dos planos)." },
  { chave: "duvidas", titulo: "Dúvidas", descricao: "Perguntas frequentes, na ordem em que aparecem." },
  { chave: "final", titulo: "Chamada final", descricao: "Faixa azul antes do rodapé." },
  { chave: "seo", titulo: "Google e redes", descricao: "Título da aba e descrição que aparecem no Google e nos links compartilhados." },
];

const iguais = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function mover<T>(lista: T[], i: number, d: -1 | 1) {
  const j = i + d;
  if (j < 0 || j >= lista.length) return lista;
  const nova = [...lista];
  [nova[i], nova[j]] = [nova[j], nova[i]];
  return nova;
}

/** Editor dos textos da página inicial (landing). */
export function FormLanding({
  inicial,
  personalizada,
}: {
  inicial: ConteudoLanding;
  personalizada: boolean;
}) {
  const [c, setC] = useState(inicial);
  const [salvo, setSalvo] = useState(inicial);
  const [aba, setAba] = useState<Secao>("topo");
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();
  const alterado = !iguais(c, salvo);
  const secao = SECOES.find((s) => s.chave === aba)!;

  /** Altera um campo da seção. */
  function muda<S extends Secao, K extends keyof ConteudoLanding[S]>(
    s: S,
    k: K,
    v: ConteudoLanding[S][K],
  ) {
    setC((x) => ({ ...x, [s]: { ...x[s], [k]: v } }));
  }

  function enviar() {
    const r = esquemaLanding.safeParse(c);
    if (!r.success) {
      const e = r.error.issues[0];
      const s = SECOES.find((x) => x.chave === e?.path[0]);
      if (s) setAba(s.chave);
      return setErro(`${s ? `${s.titulo}: ` : ""}${e?.message ?? "Confira os textos."}`);
    }
    setErro(undefined);
    iniciar(async () => {
      const res = await salvarLanding(r.data);
      if (!res.ok) return setErro(res.mensagem);
      setC(r.data);
      setSalvo(r.data);
      notificar.sucesso("Página inicial atualizada", "Os visitantes já veem os textos novos.");
    });
  }

  function restaurarSecao() {
    setC((x) => ({ ...x, [aba]: LANDING_PADRAO[aba] }));
    notificar.info("Textos padrão de volta", `Seção ${secao.titulo}. Salve para publicar.`);
  }

  function restaurarTudo() {
    notificar.confirmar({
      id: "restaurar-landing",
      mensagem: "Voltar todos os textos da página inicial ao padrão? Isso já publica.",
      confirmar: "Restaurar",
      cancelar: "Cancelar",
      aoConfirmar: () =>
        iniciar(async () => {
          const res = await restaurarLanding();
          if (!res.ok) {
            notificar.erro("Não foi possível restaurar", res.mensagem);
            return;
          }
          setC(LANDING_PADRAO);
          setSalvo(LANDING_PADRAO);
          setErro(undefined);
          notificar.sucesso("Página inicial restaurada", "Os textos padrão já estão publicados.");
        }),
    });
  }

  return (
    <>
      <section className="flex flex-col gap-4 rounded-2xl bg-primary p-5 text-primary-foreground sm:flex-row sm:items-center sm:p-6">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
            <PanelsTopLeft className="size-6" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Página inicial</h1>
            <p className="mt-0.5 max-w-xl text-sm text-primary-foreground/85">
              Textos da página pública do foodlilly. Ao salvar, a página já sai atualizada para os visitantes.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="lg"
            className="h-10 border-white/25 bg-white/10 text-primary-foreground hover:bg-white/20 hover:text-primary-foreground"
            render={<a href="/" target="_blank" rel="noopener" />}
          >
            <ExternalLink data-icon="inline-start" />
            Ver página
          </Button>
          {alterado && (
            <Button
              variant="highlight"
              size="lg"
              className="hidden h-10 px-6 sm:inline-flex"
              disabled={salvando}
              onClick={enviar}
            >
              {salvando && <LoaderCircle className="animate-spin" data-icon="inline-start" />}
              {salvando ? "Salvando..." : "Salvar e publicar"}
            </Button>
          )}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
        {/* Seções */}
        <nav
          aria-label="Seções da página"
          className="-mx-1 flex gap-2 overflow-x-auto px-1 py-1 lg:sticky lg:top-20 lg:mx-0 lg:flex-col lg:overflow-visible lg:rounded-2xl lg:bg-card lg:p-2 lg:ring-1 lg:ring-foreground/10"
        >
          {SECOES.map((s, i) => {
            const mudou = !iguais(c[s.chave], salvo[s.chave]);
            return (
              <button
                key={s.chave}
                type="button"
                aria-current={aba === s.chave ? "true" : undefined}
                onClick={(e) => {
                  setAba(s.chave);
                  // No celular as seções rolam para o lado: deixa a escolhida à vista.
                  e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
                }}
                className={cn(
                  "flex shrink-0 items-center gap-2.5 rounded-full px-3.5 py-2 text-sm font-medium ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:rounded-xl lg:ring-0",
                  aba === s.chave
                    ? "bg-primary text-primary-foreground ring-primary lg:bg-primary-soft lg:text-primary"
                    : "bg-card ring-foreground/15 hover:bg-muted lg:bg-transparent",
                )}
              >
                <span
                  className={cn(
                    "hidden size-6 shrink-0 items-center justify-center rounded-md text-xs lg:flex",
                    aba === s.chave ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                  )}
                >
                  {i + 1}
                </span>
                <span className="lg:flex-1 lg:text-left">{s.titulo}</span>
                {mudou && (
                  <span className="size-2 rounded-full bg-highlight" aria-label="(alterada)" />
                )}
              </button>
            );
          })}
        </nav>

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!salvando && alterado) enviar();
          }}
          className="flex flex-col gap-5 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold">{secao.titulo}</h2>
              <p className="text-sm text-muted-foreground">{secao.descricao}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={iguais(c[aba], LANDING_PADRAO[aba])}
              onClick={restaurarSecao}
            >
              <RotateCcw data-icon="inline-start" />
              Textos padrão
            </Button>
          </div>

          {erro && <Aviso tipo="erro">{erro}</Aviso>}

          <p className="rounded-xl bg-muted/70 px-3.5 py-2.5 text-xs text-muted-foreground">
            Use <Codigo>{"{dias}"}</Codigo> para os dias do teste grátis
            {aba === "custo" && (
              <>
                {" "}e <Codigo>{"{preco}"}</Codigo> para o preço do exemplo (R$ 12,00)
              </>
            )}
            : o número muda sozinho se o teste mudar.
          </p>

          {aba === "topo" && (
            <>
              <Texto id="topo-selo" rotulo="Selo acima do título" max={90} valor={c.topo.selo} onValor={(v) => muda("topo", "selo", v)} />
              <div className="grid gap-5 sm:grid-cols-2">
                <Texto id="topo-titulo" rotulo="Título (1ª linha, branca)" max={40} valor={c.topo.titulo} onValor={(v) => muda("topo", "titulo", v)} />
                <Texto id="topo-destaque" rotulo="Título (2ª linha, laranja)" max={40} valor={c.topo.tituloDestaque} onValor={(v) => muda("topo", "tituloDestaque", v)} />
              </div>
              <Texto id="topo-texto" rotulo="Texto" linhas={3} max={320} valor={c.topo.texto} onValor={(v) => muda("topo", "texto", v)} />
              <Texto id="topo-botao" rotulo="Botão principal" descricao="Leva ao cadastro." max={40} valor={c.topo.botao} onValor={(v) => muda("topo", "botao", v)} />
              <ListaTextos
                rotulo="Selos abaixo do botão"
                descricao="Frases curtas com o ✓ laranja."
                itens={c.topo.selos}
                max={40}
                limite={LIMITES_LANDING.selos}
                onItens={(v) => muda("topo", "selos", v)}
              />
            </>
          )}

          {aba === "custo" && (
            <>
              <Cabecalhos s="custo" c={c} muda={muda} />
              <Texto id="custo-texto" rotulo="Texto" linhas={3} max={300} valor={c.custo.texto} onValor={(v) => muda("custo", "texto", v)} />
              <Texto id="custo-rodape" rotulo="Observação abaixo dos cards" linhas={2} max={200} valor={c.custo.rodape} onValor={(v) => muda("custo", "rodape", v)} />
            </>
          )}

          {aba === "passos" && (
            <>
              <Cabecalhos s="passos" c={c} muda={muda} />
              {c.passos.passos.map((p, i) => (
                <Bloco key={i} titulo={`Passo ${i + 1}`}>
                  <EditorPar
                    id={`passo-${i}`}
                    par={p}
                    maxTitulo={60}
                    maxTexto={240}
                    onPar={(v) => muda("passos", "passos", c.passos.passos.map((x, j) => (j === i ? v : x)))}
                  />
                </Bloco>
              ))}
              <Bloco titulo="Passo 3">
                <Texto id="passo-3" rotulo="Título" descricao="Abaixo dele fica o simulador de preço." max={60} valor={c.passos.ultimo} onValor={(v) => muda("passos", "ultimo", v)} />
              </Bloco>
            </>
          )}

          {aba === "recursos" && (
            <>
              <Cabecalhos s="recursos" c={c} muda={muda} />
              <Texto id="rec-texto" rotulo="Texto" linhas={2} max={240} valor={c.recursos.texto} onValor={(v) => muda("recursos", "texto", v)} />
              <ListaObjetos
                rotulo="Cards"
                itens={c.recursos.cards}
                limite={LIMITES_LANDING.cards}
                nome={(i) => `Card ${i + 1}`}
                novo={() => ({ titulo: "", texto: "", itens: [] })}
                onItens={(v) => muda("recursos", "cards", v)}
                render={(r, onR, i) => (
                  <>
                    <EditorPar
                      id={`card-${i}`}
                      par={r}
                      maxTitulo={60}
                      maxTexto={200}
                      onPar={(v) => onR({ ...r, ...v })}
                    />
                    <ListaTextos
                      rotulo="Etiquetas"
                      itens={r.itens}
                      max={60}
                      limite={LIMITES_LANDING.itens}
                      onItens={(v) => onR({ ...r, itens: v })}
                    />
                  </>
                )}
              />
              <Bloco titulo="Faixa “Em breve”">
                <Texto id="rec-eb-titulo" rotulo="Título" max={60} valor={c.recursos.emBreveTitulo} onValor={(v) => muda("recursos", "emBreveTitulo", v)} />
                <Texto id="rec-eb-texto" rotulo="Texto" linhas={2} max={200} valor={c.recursos.emBreveTexto} onValor={(v) => muda("recursos", "emBreveTexto", v)} />
                <ListaTextos
                  rotulo="Etiquetas"
                  descricao="Sem etiquetas, a faixa mostra só o título e o texto."
                  itens={c.recursos.emBreve}
                  max={60}
                  limite={LIMITES_LANDING.emBreve}
                  onItens={(v) => muda("recursos", "emBreve", v)}
                />
              </Bloco>
              <Bloco titulo="Diferenciais (3, abaixo da faixa)">
                {c.recursos.diferenciais.map((d, i) => (
                  <EditorPar
                    key={i}
                    id={`dif-${i}`}
                    par={d}
                    lado
                    maxTitulo={50}
                    maxTexto={80}
                    onPar={(v) => muda("recursos", "diferenciais", c.recursos.diferenciais.map((x, j) => (j === i ? v : x)))}
                  />
                ))}
              </Bloco>
            </>
          )}

          {aba === "planos" && (
            <>
              <Cabecalhos s="planos" c={c} muda={muda} />
              <Texto id="pl-texto" rotulo="Texto" linhas={2} max={240} valor={c.planos.texto} onValor={(v) => muda("planos", "texto", v)} />
              <Bloco titulo="Linha do tempo do teste">
                {c.planos.etapas.map((d, i) => (
                  <EditorPar
                    key={i}
                    id={`etapa-${i}`}
                    par={d}
                    lado
                    maxTitulo={30}
                    maxTexto={100}
                    onPar={(v) => muda("planos", "etapas", c.planos.etapas.map((x, j) => (j === i ? v : x)))}
                  />
                ))}
              </Bloco>
              <Texto id="pl-botao" rotulo="Botão dos cartões de planos" max={40} valor={c.planos.botao} onValor={(v) => muda("planos", "botao", v)} />
              <Texto id="pl-rodape" rotulo="Observação abaixo dos planos" linhas={2} max={200} valor={c.planos.rodape} onValor={(v) => muda("planos", "rodape", v)} />
            </>
          )}

          {aba === "duvidas" && (
            <>
              <Cabecalhos s="duvidas" c={c} muda={muda} />
              <ListaObjetos
                rotulo="Perguntas"
                itens={c.duvidas.perguntas}
                limite={LIMITES_LANDING.perguntas}
                nome={(i) => `Pergunta ${i + 1}`}
                novo={() => ({ pergunta: "", resposta: "" })}
                onItens={(v) => muda("duvidas", "perguntas", v)}
                render={(q, onQ, i) => (
                  <>
                    <Texto id={`perg-${i}`} rotulo="Pergunta" max={140} valor={q.pergunta} onValor={(v) => onQ({ ...q, pergunta: v })} />
                    <Texto id={`resp-${i}`} rotulo="Resposta" linhas={4} max={800} valor={q.resposta} onValor={(v) => onQ({ ...q, resposta: v })} />
                  </>
                )}
              />
            </>
          )}

          {aba === "final" && (
            <>
              <Texto id="fim-titulo" rotulo="Título" max={90} valor={c.final.titulo} onValor={(v) => muda("final", "titulo", v)} />
              <Texto id="fim-texto" rotulo="Texto" linhas={2} max={240} valor={c.final.texto} onValor={(v) => muda("final", "texto", v)} />
              <Texto id="fim-botao" rotulo="Botão" max={40} valor={c.final.botao} onValor={(v) => muda("final", "botao", v)} />
            </>
          )}

          {aba === "seo" && (
            <>
              <Texto id="seo-titulo" rotulo="Título da página" descricao="Aparece na aba do navegador e como título no Google." max={70} valor={c.seo.titulo} onValor={(v) => muda("seo", "titulo", v)} />
              <Texto id="seo-descricao" rotulo="Descrição" descricao="O resumo abaixo do título no Google (até uns 160 caracteres aparecem inteiros)." linhas={3} max={200} valor={c.seo.descricao} onValor={(v) => muda("seo", "descricao", v)} />
              <div className="rounded-xl p-4 ring-1 ring-foreground/10">
                <p className="text-xs text-muted-foreground">Prévia no Google</p>
                <p className="mt-1 truncate text-lg text-primary">
                  {c.seo.titulo.replaceAll("{dias}", "7") || "Título da página"}
                </p>
                <p className="line-clamp-2 text-sm text-muted-foreground">
                  {c.seo.descricao.replaceAll("{dias}", "7")}
                </p>
              </div>
            </>
          )}

          <div className="flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              className="text-muted-foreground"
              disabled={salvando || (!personalizada && iguais(salvo, LANDING_PADRAO))}
              onClick={restaurarTudo}
            >
              <RotateCcw data-icon="inline-start" />
              Restaurar a página toda
            </Button>
            <Button type="submit" size="lg" disabled={!alterado || salvando} className="hidden h-11 px-8 sm:inline-flex">
              {salvando && <LoaderCircle className="animate-spin" data-icon="inline-start" />}
              {salvando ? "Salvando..." : "Salvar e publicar"}
            </Button>
          </div>
        </form>
      </div>

      {alterado && (
        <>
          <div className="h-16 sm:hidden" aria-hidden />
          <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 p-3 backdrop-blur sm:hidden">
            <Button size="lg" className="h-11 w-full" disabled={salvando} onClick={enviar}>
              {salvando && <LoaderCircle className="animate-spin" data-icon="inline-start" />}
              {salvando ? "Salvando..." : "Salvar e publicar"}
            </Button>
          </div>
        </>
      )}
    </>
  );
}

function Codigo({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded bg-card px-1 py-px font-mono text-[11px] text-foreground ring-1 ring-foreground/10">
      {children}
    </code>
  );
}

/** Rótulo (laranja, acima) e título da seção. */
function Cabecalhos<S extends "custo" | "passos" | "recursos" | "planos" | "duvidas">({
  s,
  c,
  muda,
}: {
  s: S;
  c: ConteudoLanding;
  muda: (s: S, k: "rotulo" | "titulo", v: string) => void;
}) {
  return (
    <div className="grid gap-5 sm:grid-cols-[1fr_2fr]">
      <Texto id={`${s}-rotulo`} rotulo="Rótulo (laranja)" max={50} valor={c[s].rotulo} onValor={(v) => muda(s, "rotulo", v)} />
      <Texto id={`${s}-titulo`} rotulo="Título" max={90} valor={c[s].titulo} onValor={(v) => muda(s, "titulo", v)} />
    </div>
  );
}

function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 rounded-xl bg-muted/40 p-4 ring-1 ring-foreground/10">
      <legend className="sr-only">{titulo}</legend>
      <p className="text-sm font-semibold" aria-hidden>
        {titulo}
      </p>
      {children}
    </fieldset>
  );
}

const classeCampo =
  "w-full rounded-lg border border-input bg-card px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive";

function Texto({
  id,
  rotulo,
  descricao,
  valor,
  onValor,
  max,
  linhas,
}: {
  id: string;
  rotulo: string;
  descricao?: string;
  valor: string;
  onValor: (v: string) => void;
  max: number;
  linhas?: number;
}) {
  const vazio = !valor.trim();
  return (
    <CampoModal id={id} rotulo={rotulo} descricao={descricao}>
      {linhas ? (
        <textarea
          id={id}
          value={valor}
          rows={linhas}
          maxLength={max}
          aria-invalid={vazio || undefined}
          onChange={(e) => onValor(e.target.value)}
          className={cn(classeCampo, "resize-y py-2 leading-relaxed")}
        />
      ) : (
        <Input
          id={id}
          value={valor}
          maxLength={max}
          aria-invalid={vazio || undefined}
          onChange={(e) => onValor(e.target.value)}
          className={cn(classeCampo, "h-10")}
        />
      )}
      <p className={cn("text-right text-[11px] tabular-nums", vazio ? "text-destructive" : "text-muted-foreground")}>
        {vazio ? "Obrigatório · " : ""}
        {valor.length}/{max}
      </p>
    </CampoModal>
  );
}

function EditorPar({
  id,
  par,
  onPar,
  maxTitulo,
  maxTexto,
  lado,
}: {
  id: string;
  par: Par;
  onPar: (p: Par) => void;
  maxTitulo: number;
  maxTexto: number;
  /** Título e texto lado a lado (textos curtos). */
  lado?: boolean;
}) {
  return (
    <div className={cn("grid gap-4", lado && "sm:grid-cols-2")}>
      <Texto id={`${id}-t`} rotulo="Título" max={maxTitulo} valor={par.titulo} onValor={(v) => onPar({ ...par, titulo: v })} />
      <Texto
        id={`${id}-d`}
        rotulo="Texto"
        max={maxTexto}
        linhas={lado ? undefined : 2}
        valor={par.texto}
        onValor={(v) => onPar({ ...par, texto: v })}
      />
    </div>
  );
}

function BotoesOrdem({
  i,
  total,
  nome,
  min,
  onMover,
  onRemover,
}: {
  i: number;
  total: number;
  nome: string;
  min: number;
  onMover: (d: -1 | 1) => void;
  onRemover: () => void;
}) {
  const botao =
    "flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-35";
  return (
    <div className="flex shrink-0 items-center">
      <button type="button" className={botao} disabled={i === 0} onClick={() => onMover(-1)} aria-label={`Subir ${nome}`}>
        <ArrowUp className="size-4" />
      </button>
      <button type="button" className={botao} disabled={i === total - 1} onClick={() => onMover(1)} aria-label={`Descer ${nome}`}>
        <ArrowDown className="size-4" />
      </button>
      <button
        type="button"
        className={cn(botao, "hover:bg-destructive/10 hover:text-destructive")}
        disabled={total <= min}
        onClick={onRemover}
        aria-label={`Remover ${nome}`}
      >
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}

/** Lista de frases curtas (selos, etiquetas), com ordem. */
function ListaTextos({
  rotulo,
  descricao,
  itens,
  onItens,
  max,
  limite,
}: {
  rotulo: string;
  descricao?: string;
  itens: string[];
  onItens: (v: string[]) => void;
  max: number;
  limite: { min: number; max: number };
}) {
  return (
    <div className="flex flex-col gap-2">
      <div>
        <p className="text-sm font-medium">{rotulo}</p>
        {descricao && <p className="text-xs text-muted-foreground">{descricao}</p>}
      </div>
      {itens.map((t, i) => (
        <div key={i} className="flex items-center gap-1">
          <Input
            value={t}
            maxLength={max}
            aria-label={`${rotulo} ${i + 1}`}
            aria-invalid={!t.trim() || undefined}
            onChange={(e) => onItens(itens.map((x, j) => (j === i ? e.target.value : x)))}
            className={cn(classeCampo, "h-9 min-w-0 flex-1")}
          />
          <BotoesOrdem
            i={i}
            total={itens.length}
            nome={`${rotulo.toLowerCase()} ${i + 1}`}
            min={limite.min}
            onMover={(d) => onItens(mover(itens, i, d))}
            onRemover={() => onItens(itens.filter((_, j) => j !== i))}
          />
        </div>
      ))}
      {itens.length < limite.max && (
        <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => onItens([...itens, ""])}>
          <Plus data-icon="inline-start" />
          Adicionar
        </Button>
      )}
    </div>
  );
}

/** Lista de blocos (cards, perguntas), com ordem. */
function ListaObjetos<T>({
  rotulo,
  itens,
  onItens,
  limite,
  nome,
  novo,
  render,
}: {
  rotulo: string;
  itens: T[];
  onItens: (v: T[]) => void;
  limite: { min: number; max: number };
  nome: (i: number) => string;
  novo: () => T;
  render: (item: T, onItem: (v: T) => void, i: number) => React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-medium">
        {rotulo} <span className="font-normal text-muted-foreground">({itens.length} de até {limite.max})</span>
      </p>
      {itens.map((item, i) => (
        <fieldset key={i} className="flex flex-col gap-4 rounded-xl bg-muted/40 p-4 ring-1 ring-foreground/10">
          <legend className="sr-only">{nome(i)}</legend>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold" aria-hidden>
              {nome(i)}
            </p>
            <BotoesOrdem
              i={i}
              total={itens.length}
              nome={nome(i).toLowerCase()}
              min={limite.min}
              onMover={(d) => onItens(mover(itens, i, d))}
              onRemover={() => onItens(itens.filter((_, j) => j !== i))}
            />
          </div>
          {render(item, (v) => onItens(itens.map((x, j) => (j === i ? v : x))), i)}
        </fieldset>
      ))}
      {itens.length < limite.max && (
        <Button type="button" variant="outline" className="w-fit" onClick={() => onItens([...itens, novo()])}>
          <Plus data-icon="inline-start" />
          Adicionar {rotulo === "Cards" ? "card" : "pergunta"}
        </Button>
      )}
    </div>
  );
}
