"use client";

import { useLayoutEffect, useState, useTransition } from "react";
import { AlertTriangle, Check, LoaderCircle, MapPin, Pencil, Plus, Ruler, Save, Trash2 } from "lucide-react";
import { cn } from "cn";

import { CampoModal, ModalExcluir, ModalFormulario } from "@/components/cadastro";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatarMoeda, mascaraMilhar, mascaraMoeda, paraNumero, paraTexto } from "@/lib/numero-br";
import { plural } from "@/lib/texto";

import { bairroPorNome, coordenadas, MODOS_TAXA, type Bairro, type ConfigEntregas, type ContextoEntrega } from "../_comum/entregas";
import { ModalEndereco } from "../_comum/modal-cliente";
import { textoEndereco, type EnderecoPartes } from "../_comum/tipos";
import { excluirBairro, salvarBairro, salvarConfigEntregas } from "./actions";

const num = (t: string) => {
  const n = paraNumero(t);
  return n == null || Number.isNaN(n) ? 0 : n;
};
const moeda = (v: number) => paraTexto(v, 2);
type FaixaTexto = { ateKm: string; taxa: string };
const MAX_FAIXAS = 10;

export function AbaTaxas({ ctx, bairrosClientes }: { ctx: ContextoEntrega; bairrosClientes: string[] }) {
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <CardCobranca config={ctx.config} />
      <CardBairros bairros={ctx.bairros} bairrosClientes={bairrosClientes} modo={ctx.config.modo} />
    </div>
  );
}

// ------------------------------------------------------------------ Forma de cobrar

function CardCobranca({ config }: { config: ConfigEntregas }) {
  const inicial = () => ({
    modo: config.modo,
    taxaFixa: config.taxaFixa ? moeda(config.taxaFixa) : "",
    origem: config.origem,
    faixas: config.faixas.map((f) => ({ ateKm: paraTexto(f.ateKm), taxa: moeda(f.taxa) })),
  });
  const [f, setF] = useState(inicial);
  // Dados novos do servidor (depois de salvar) substituem o formulário.
  const [base, setBase] = useState(config);
  if (base !== config) {
    setBase(config);
    setF(inicial());
  }
  const [endereco, setEndereco] = useState(false);
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();
  useLayoutEffect(() => () => setEndereco(false), []);

  const muda = (novo: Partial<typeof f>) => (setF((x) => ({ ...x, ...novo })), setErro(undefined));
  const mudaFaixa = (i: number, novo: Partial<FaixaTexto>) => muda({ faixas: f.faixas.map((x, j) => (j === i ? { ...x, ...novo } : x)) });
  const semCoordenadas = f.origem && !coordenadas(f.origem);

  function salvar() {
    const faixas = f.faixas.filter((x) => x.ateKm.trim() || x.taxa.trim()).map((x) => ({ ateKm: num(x.ateKm), taxa: num(x.taxa) }));
    if (faixas.some((x) => x.ateKm <= 0)) return setErro("Cada faixa precisa da distância (até quantos km).");
    if (f.modo === "distancia" && !faixas.length) return setErro("Cadastre pelo menos uma faixa de distância.");
    if (f.modo === "distancia" && !f.origem) return setErro("Informe o endereço de saída para calcular a distância.");
    iniciar(async () => {
      const r = await salvarConfigEntregas({ modo: f.modo, taxaFixa: num(f.taxaFixa), origem: f.origem, faixas });
      if (r.ok) notificar.sucesso("Taxa de entrega salva", MODOS_TAXA[f.modo].rotulo);
      else setErro(r.mensagem);
    });
  }

  return (
    <section className="flex flex-col gap-5 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:p-6">
      <div>
        <h2 className="font-semibold">Taxa de entrega do cliente</h2>
        <p className="text-sm text-muted-foreground">Ao escolher o cliente na encomenda, a taxa é sugerida por aqui (dá para mudar em cada pedido).</p>
      </div>

      <div role="radiogroup" aria-label="Forma de cobrar" className="grid gap-2 sm:grid-cols-2">
        {(Object.keys(MODOS_TAXA) as ConfigEntregas["modo"][]).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={f.modo === m}
            onClick={() => muda({ modo: m })}
            className={cn("flex flex-col gap-0.5 rounded-xl px-3 py-2.5 text-left ring-1 transition-colors", f.modo === m ? "bg-primary-soft ring-primary" : "ring-foreground/15 hover:bg-muted")}
          >
            <span className="flex items-center gap-2 text-sm font-medium">
              {f.modo === m && <Check className="size-4 text-primary" />}
              {MODOS_TAXA[m].rotulo}
            </span>
            <span className="text-xs text-muted-foreground">{MODOS_TAXA[m].descricao}</span>
          </button>
        ))}
      </div>

      {f.modo === "fixa" && (
        <CampoModal id="taxa-fixa" rotulo="Taxa fixa (R$)">
          <Input id="taxa-fixa" inputMode="numeric" value={f.taxaFixa} placeholder="0,00" onChange={(e) => muda({ taxaFixa: mascaraMoeda(e.target.value) })} className="h-10 max-w-40" />
        </CampoModal>
      )}

      {f.modo === "bairro" && <p className="rounded-xl bg-muted/60 px-3 py-2.5 text-sm text-muted-foreground">A taxa de cada bairro fica na lista de bairros. O bairro do cliente é escolhido sozinho pelo endereço.</p>}

      {f.modo === "distancia" && (
        <>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Endereço de saída</p>
            {f.origem ? (
              <div className="flex items-start gap-3 rounded-xl bg-muted/60 p-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <p className="min-w-0 flex-1 text-sm">{textoEndereco(f.origem)}</p>
                <button type="button" aria-label="Alterar endereço de saída" onClick={() => setEndereco(true)} className="flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-card">
                  <Pencil className="size-4" />
                </button>
              </div>
            ) : (
              <Button variant="outline" className="self-start" onClick={() => setEndereco(true)}>
                <MapPin data-icon="inline-start" />
                Informar endereço de saída
              </Button>
            )}
            {semCoordenadas && (
              <p className="flex items-start gap-1.5 text-xs text-highlight-strong">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                Não achamos este endereço no mapa. Confira a rua e o número.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Faixas de distância</p>
              {f.faixas.length < MAX_FAIXAS && (
                <button type="button" onClick={() => muda({ faixas: [...f.faixas, { ateKm: "", taxa: "" }] })} className="flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-primary hover:bg-primary-soft">
                  <Plus className="size-4" />
                  Faixa
                </button>
              )}
            </div>
            <ul className="flex flex-col gap-2">
              {f.faixas.map((x, i) => (
                <li key={i} className="flex items-center gap-2 text-sm">
                  <span className="w-8 text-muted-foreground">até</span>
                  <Input aria-label={`Faixa ${i + 1}: até quantos km`} inputMode="decimal" value={x.ateKm} placeholder="0" onChange={(e) => mudaFaixa(i, { ateKm: mascaraMilhar(e.target.value, 1) })} className="h-10 w-20 text-right" />
                  <span className="text-muted-foreground">km</span>
                  <span className="ml-2 text-muted-foreground">R$</span>
                  <Input aria-label={`Faixa ${i + 1}: taxa`} inputMode="numeric" value={x.taxa} placeholder="0,00" onChange={(e) => mudaFaixa(i, { taxa: mascaraMoeda(e.target.value) })} className="h-10 w-28" />
                  <button type="button" aria-label={`Remover faixa ${i + 1}`} onClick={() => muda({ faixas: f.faixas.filter((_, j) => j !== i) })} className="ml-auto flex size-9 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10">
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Ruler className="mt-0.5 size-3.5 shrink-0" />
              Distância em linha reta (o caminho de carro costuma ser um pouco maior). Acima da última faixa, a taxa é digitada.
            </p>
          </div>
        </>
      )}

      {erro && <p className="text-sm text-destructive">{erro}</p>}
      <Button size="lg" className="h-11 self-start" disabled={salvando} onClick={salvar}>
        {salvando ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <Save data-icon="inline-start" />}
        {salvando ? "Salvando..." : "Salvar"}
      </Button>

      {endereco && (
        <ModalEndereco
          inicial={f.origem}
          titulo="endereço de saída"
          onFechar={() => setEndereco(false)}
          onSalvar={(p: EnderecoPartes) => {
            muda({ origem: p });
            setEndereco(false);
          }}
        />
      )}
    </section>
  );
}

// ------------------------------------------------------------------ Bairros

type ModalB = { tipo: "novo"; nome?: string } | { tipo: "editar"; b: Bairro } | { tipo: "excluir"; b: Bairro } | null;

function CardBairros({ bairros, bairrosClientes, modo }: { bairros: Bairro[]; bairrosClientes: string[]; modo: ConfigEntregas["modo"] }) {
  const [modal, setModal] = useState<ModalB>(null);
  useLayoutEffect(() => () => setModal(null), []);
  const sugestoes = bairrosClientes.filter((n) => !bairroPorNome(bairros, n)).sort((a, b) => a.localeCompare(b, "pt-BR")).slice(0, 12);

  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Bairros atendidos</h2>
          <p className="text-sm text-muted-foreground">
            Taxa cobrada do cliente{modo === "bairro" ? "" : " (quando a cobrança é por bairro)"} e quanto o entregador recebe (quem é pago por bairro).
          </p>
        </div>
        <Button variant="highlight" className="shrink-0" onClick={() => setModal({ tipo: "novo" })}>
          <Plus data-icon="inline-start" />
          Bairro
        </Button>
      </div>

      {sugestoes.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-xs text-muted-foreground">Bairros dos seus clientes:</p>
          <div className="flex flex-wrap gap-1.5">
            {sugestoes.map((n) => (
              <button key={n} type="button" onClick={() => setModal({ tipo: "novo", nome: n })} className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs ring-1 ring-foreground/15 hover:bg-muted">
                <Plus className="size-3" />
                {n}
              </button>
            ))}
          </div>
        </div>
      )}

      {bairros.length === 0 ? (
        <p className="rounded-xl bg-muted/60 px-3 py-6 text-center text-sm text-muted-foreground">Nenhum bairro cadastrado.</p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">{plural(bairros.length, "bairro", "bairros")}</p>
          <ul className="flex flex-col divide-y rounded-xl ring-1 ring-foreground/10">
            {bairros.map((b) => (
              <li key={b.id} className="flex items-center gap-3 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{b.nome}</p>
                  <p className="text-xs text-muted-foreground">
                    Cliente paga {formatarMoeda(b.taxa)}
                    {b.pagamento != null ? ` · entregador recebe ${formatarMoeda(b.pagamento)}` : ""}
                  </p>
                </div>
                <button type="button" aria-label={`Editar ${b.nome}`} onClick={() => setModal({ tipo: "editar", b })} className="flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
                  <Pencil className="size-4" />
                </button>
                <button type="button" aria-label={`Excluir ${b.nome}`} onClick={() => setModal({ tipo: "excluir", b })} className="flex size-8 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10">
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {(modal?.tipo === "novo" || modal?.tipo === "editar") && (
        <ModalBairro bairro={modal.tipo === "editar" ? modal.b : undefined} nomeInicial={modal.tipo === "novo" ? modal.nome : undefined} onFechar={() => setModal(null)} />
      )}
      {modal?.tipo === "excluir" && (
        <ModalExcluir
          item="bairro"
          nome={modal.b.nome}
          consequencia="As encomendas desse bairro ficam sem bairro (a taxa já cobrada não muda)."
          detalhes={[{ rotulo: "Taxa", valor: formatarMoeda(modal.b.taxa) }]}
          excluir={() => excluirBairro(modal.b.id)}
          onFechar={() => setModal(null)}
          onConcluido={(t, d) => {
            notificar.sucesso(t, d);
            setModal(null);
          }}
        />
      )}
    </section>
  );
}

function ModalBairro({ bairro: b, nomeInicial, onFechar }: { bairro?: Bairro; nomeInicial?: string; onFechar: () => void }) {
  const [nome, setNome] = useState(b?.nome ?? nomeInicial ?? "");
  const [taxa, setTaxa] = useState(b ? moeda(b.taxa) : "");
  const [pagamento, setPagamento] = useState(b?.pagamento != null ? moeda(b.pagamento) : "");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();

  function enviar() {
    if (!nome.trim()) return setErros({ nome: "Informe o bairro." });
    iniciar(async () => {
      const r = await salvarBairro({ nome, taxa: num(taxa), pagamento: pagamento.trim() ? num(pagamento) : null }, b?.id);
      if (r.ok) {
        notificar.sucesso(b ? "Bairro atualizado" : "Bairro cadastrado", nome.trim());
        onFechar();
      } else {
        setErros(r.erros ?? {});
        setErro(r.mensagem);
      }
    });
  }

  return (
    <ModalFormulario
      editando={!!b}
      item="bairro"
      subtitulo={b?.nome}
      descricaoNovo="Taxa do cliente e pagamento do entregador nesse bairro."
      salvando={salvando}
      erroGeral={erro}
      onFechar={onFechar}
      onEnviar={enviar}
    >
      <CampoModal id="bai-nome" rotulo="Bairro *" erro={erros.nome}>
        <Input id="bai-nome" value={nome} maxLength={100} aria-invalid={!!erros.nome} onChange={(e) => (setNome(e.target.value), setErros({}))} className="h-10" />
      </CampoModal>
      <div className="grid grid-cols-2 gap-4">
        <CampoModal id="bai-taxa" rotulo="Taxa do cliente (R$)">
          <Input id="bai-taxa" inputMode="numeric" value={taxa} placeholder="0,00" onChange={(e) => setTaxa(mascaraMoeda(e.target.value))} className="h-10" />
        </CampoModal>
        <CampoModal id="bai-pag" rotulo="Entregador recebe (R$)" descricao="Opcional. Vazio = o valor padrão dele.">
          <Input id="bai-pag" inputMode="numeric" value={pagamento} placeholder="0,00" onChange={(e) => setPagamento(mascaraMoeda(e.target.value))} className="h-10" />
        </CampoModal>
      </div>
    </ModalFormulario>
  );
}
