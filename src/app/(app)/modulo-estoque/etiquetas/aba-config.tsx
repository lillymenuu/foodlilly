"use client";

import { useState, useTransition } from "react";
import { Check, Columns3, Lock, LoaderCircle, Printer, Ruler, Tags } from "lucide-react";
import { cn } from "cn";

import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  CONSERVACAO,
  LIMITES_PAPEL,
  TAMANHOS,
  type CamposEtiqueta,
  type ConfigEtiquetas,
} from "@/lib/etiquetas";
import { paraNumero, paraTexto } from "@/lib/numero-br";

import { salvarConfig } from "./actions";
import { desenhoDoItem, larguraBobina, type ItemFila } from "./fila";
import { PreviaEtiqueta } from "./previa";
import { caminhoRastreio } from "./tipos";

const EXEMPLO: ItemFila = {
  chave: "exemplo",
  tipo: "validade",
  produtoId: null,
  emitidaId: null,
  nome: "Frango desfiado temperado",
  conservacao: "resfriado",
  manipuladoEm: "2026-12-10T17:30:00.000Z",
  validadeEm: "2026-12-13T17:30:00.000Z",
  responsavel: "Maria",
  lote: "L0412",
  quantidade: "2 kg",
  instrucao: CONSERVACAO.resfriado.instrucao,
  copias: 1,
};
const QR_EXEMPLO = `https://foodlilly.app${caminhoRastreio("00000000-0000-4000-8000-000000000000")}`;

const CAMPOS: { chave: keyof CamposEtiqueta; rotulo: string; dica: string }[] = [
  { chave: "manipulacao", rotulo: "Data de manipulação", dica: "Dia e hora em que foi preparado ou aberto" },
  { chave: "conservacao", rotulo: "Conservação", dica: "Ambiente, resfriado ou congelado" },
  { chave: "lote", rotulo: "Lote e quantidade", dica: "Campos a mais ao fazer a etiqueta" },
  { chave: "instrucao", rotulo: "Instrução de conservação", dica: "Ex.: Manter sob refrigeração" },
  { chave: "qr", rotulo: "QR de rastreio", dica: "Abre os dados da etiqueta no sistema" },
];

const igual = (a: ConfigEtiquetas, b: ConfigEtiquetas) => JSON.stringify(a) === JSON.stringify(b);
const medida = (t: string) => paraNumero(t) ?? NaN;

export function AbaConfig({ config }: { config: ConfigEtiquetas }) {
  const [origem, setOrigem] = useState(config);
  const [c, setC] = useState(config);
  const [textoL, setTextoL] = useState(paraTexto(config.largura));
  const [textoA, setTextoA] = useState(paraTexto(config.altura));
  const [textoVao, setTextoVao] = useState(paraTexto(config.vaoColunas));
  const [salvando, iniciar] = useTransition();

  // Dados novos do servidor (depois de salvar) substituem o rascunho.
  if (origem !== config) {
    setOrigem(config);
    setC(config);
    setTextoL(paraTexto(config.largura));
    setTextoA(paraTexto(config.altura));
    setTextoVao(paraTexto(config.vaoColunas));
  }

  const preset = TAMANHOS.find((t) => t.largura === c.largura && t.altura === c.altura);
  const [outro, setOutro] = useState(!preset);
  const foraDoLimite = (n: number, max = LIMITES_PAPEL.max, min = LIMITES_PAPEL.min) =>
    !Number.isFinite(n) || n < min || n > max;
  const erroL = foraDoLimite(medida(textoL));
  const erroA = foraDoLimite(medida(textoA));
  const erroVao = c.colunas > 1 && foraDoLimite(medida(textoVao), LIMITES_PAPEL.vaoMax, 0);
  const valido = !erroL && !erroA && !erroVao;
  const alterado = !igual(c, config);

  function escolherTamanho(largura: number, altura: number) {
    setOutro(false);
    setC((a) => ({ ...a, largura, altura }));
    setTextoL(paraTexto(largura));
    setTextoA(paraTexto(altura));
  }

  function salvar() {
    if (!valido) return;
    iniciar(async () => {
      const r = await salvarConfig(c);
      if (r.ok) notificar.sucesso("Configurações salvas", `Etiqueta de ${c.largura} × ${c.altura} mm.`);
      else notificar.erro("Não foi possível salvar", r.mensagem);
    });
  }

  const desenho = desenhoDoItem(EXEMPLO, c, c.campos.qr ? QR_EXEMPLO : null);
  const bobina = larguraBobina(c);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem]">
      <div className="flex min-w-0 flex-col gap-5">
        <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
          <Titulo icone={Ruler} titulo="Tamanho da etiqueta" descricao="Largura × altura de uma etiqueta, em milímetros." />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
            {TAMANHOS.map((t) => {
              const ativo = !outro && t.largura === c.largura && t.altura === c.altura;
              const escala = 28 / Math.max(t.largura, t.altura);
              return (
                <button
                  key={`${t.largura}x${t.altura}`}
                  type="button"
                  aria-pressed={ativo}
                  onClick={() => escolherTamanho(t.largura, t.altura)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    ativo ? "border-primary bg-primary-soft ring-1 ring-primary" : "hover:bg-muted/60",
                  )}
                >
                  <span className="flex size-8 shrink-0 items-center justify-center">
                    <span
                      className={cn("rounded-[3px] border-2", ativo ? "border-primary" : "border-muted-foreground/50")}
                      style={{ width: t.largura * escala, height: t.altura * escala }}
                    />
                  </span>
                  <span className="min-w-0">
                    <span className={cn("block text-sm font-semibold tabular-nums", ativo && "text-primary")}>
                      {t.largura} × {t.altura}
                    </span>
                    <span className="block text-xs leading-snug text-muted-foreground">{t.dica}</span>
                  </span>
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={outro}
              onClick={() => setOutro(true)}
              className={cn(
                "flex items-center justify-center rounded-xl border border-dashed p-3 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                outro ? "border-primary bg-primary-soft text-primary" : "text-muted-foreground hover:bg-muted/60",
              )}
            >
              Outro tamanho
            </button>
          </div>
          {outro && (
            <div className="flex flex-wrap items-end gap-3">
              <Medida
                id="cf-largura"
                rotulo="Largura"
                valor={textoL}
                erro={erroL}
                onValor={(t) => {
                  setTextoL(t);
                  if (!foraDoLimite(medida(t))) setC((a) => ({ ...a, largura: medida(t) }));
                }}
              />
              <span className="pb-2.5 text-muted-foreground">×</span>
              <Medida
                id="cf-altura"
                rotulo="Altura"
                valor={textoA}
                erro={erroA}
                onValor={(t) => {
                  setTextoA(t);
                  if (!foraDoLimite(medida(t))) setC((a) => ({ ...a, altura: medida(t) }));
                }}
              />
              {(erroL || erroA) && (
                <p className="w-full text-xs text-destructive">
                  Use medidas entre {LIMITES_PAPEL.min} e {LIMITES_PAPEL.max} mm.
                </p>
              )}
            </div>
          )}
        </section>

        <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
          <Titulo
            icone={Columns3}
            titulo="Bobina"
            descricao="Quantas etiquetas lado a lado o papel tem. A maioria das bobinas térmicas tem uma só."
          />
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Colunas</span>
              <div role="radiogroup" aria-label="Colunas" className="inline-flex gap-1 rounded-lg bg-muted p-1">
                {Array.from({ length: LIMITES_PAPEL.colunasMax }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={c.colunas === n}
                    onClick={() => setC((a) => ({ ...a, colunas: n }))}
                    className={cn(
                      "size-9 rounded-md text-sm font-semibold transition-colors",
                      c.colunas === n ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            {c.colunas > 1 && (
              <Medida
                id="cf-vao"
                rotulo="Vão entre colunas"
                valor={textoVao}
                erro={erroVao}
                onValor={(t) => {
                  setTextoVao(t);
                  if (!foraDoLimite(medida(t), LIMITES_PAPEL.vaoMax, 0)) setC((a) => ({ ...a, vaoColunas: medida(t) }));
                }}
              />
            )}
          </div>
          {erroVao && <p className="text-xs text-destructive">Use um vão entre 0 e {LIMITES_PAPEL.vaoMax} mm.</p>}
          <div className="flex flex-col gap-2 rounded-xl bg-muted p-4">
            <div className="mx-auto flex w-full" style={{ maxWidth: `${Math.min(100, (bobina / c.altura) * 18)}%`, gap: `${(c.vaoColunas / bobina) * 100}%` }}>
              {Array.from({ length: c.colunas }, (_, i) => (
                <div key={i} style={{ width: `${(c.largura / bobina) * 100}%` }}>
                  <PreviaEtiqueta desenho={desenho} largura={c.largura} altura={c.altura} rotulo={`Coluna ${i + 1}`} />
                </div>
              ))}
            </div>
            <p className="text-center text-xs text-muted-foreground tabular-nums">
              Bobina de {paraTexto(bobina)} mm · cada linha sai como uma página do PDF
            </p>
          </div>
        </section>

        <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
          <Titulo icone={Tags} titulo="O que sai na etiqueta" descricao="O que não couber no tamanho escolhido fica de fora, do menos ao mais importante." />
          <ul className="flex flex-col divide-y rounded-xl border">
            {["Nome do produto", "Validade (data e hora)", "Responsável"].map((r) => (
              <li key={r} className="flex items-center gap-3 px-4 py-3">
                <span className="flex-1 text-sm font-medium">{r}</span>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Lock className="size-3.5" />
                  Sempre
                </span>
              </li>
            ))}
            {CAMPOS.map((campo) => (
              <li key={campo.chave}>
                <label className="flex cursor-pointer items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{campo.rotulo}</span>
                    <span className="block text-xs text-muted-foreground">{campo.dica}</span>
                  </span>
                  <Switch
                    checked={c.campos[campo.chave]}
                    onCheckedChange={(v) => setC((a) => ({ ...a, campos: { ...a.campos, [campo.chave]: v } }))}
                  />
                </label>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-4 lg:self-start">
        <section className="flex flex-col gap-3 rounded-2xl border bg-card p-5">
          <h2 className="flex items-center justify-between font-semibold">
            Prévia
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {paraTexto(c.largura)} × {paraTexto(c.altura)} mm
            </span>
          </h2>
          <div className="flex justify-center rounded-xl bg-muted p-4">
            <div style={{ width: `${Math.min(100, (c.largura / c.altura) * 62)}%` }}>
              <PreviaEtiqueta desenho={desenho} largura={c.largura} altura={c.altura} />
            </div>
          </div>
          {desenho.omitidos.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Não coube: {desenho.omitidos.join(", ").toLowerCase()}.
            </p>
          )}
          <Button size="lg" className="h-11" disabled={!alterado || !valido || salvando} onClick={salvar}>
            {salvando ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <Check data-icon="inline-start" />}
            {salvando ? "Salvando..." : "Salvar configurações"}
          </Button>
        </section>

        <section className="flex flex-col gap-3 rounded-2xl border bg-card p-5 text-sm">
          <h2 className="flex items-center gap-2 font-semibold">
            <Printer className="size-4 text-primary" />
            Como configurar a impressora
          </h2>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-muted-foreground marker:font-semibold marker:text-foreground">
            <li>Instale o driver do fabricante (Elgin, Argox, Zebra, Brother…) no computador ou use o aplicativo de impressão do celular.</li>
            <li>
              Nas preferências da impressora, crie um papel de{" "}
              <strong className="text-foreground tabular-nums">
                {paraTexto(bobina)} × {paraTexto(c.altura)} mm
              </strong>{" "}
              e escolha o sensor de vão (gap) da bobina.
            </li>
            <li>Ao imprimir, escolha a impressora térmica, margens &quot;Nenhuma&quot; e escala 100% (tamanho real).</li>
            <li>Faça um teste com uma etiqueta antes de imprimir muitas.</li>
          </ol>
        </section>
      </div>
    </div>
  );
}

function Titulo({ icone: Icone, titulo, descricao }: { icone: typeof Ruler; titulo: string; descricao: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
        <Icone className="size-4" />
      </span>
      <div>
        <h2 className="font-semibold">{titulo}</h2>
        <p className="text-sm text-muted-foreground">{descricao}</p>
      </div>
    </div>
  );
}

function Medida({
  id,
  rotulo,
  valor,
  erro,
  onValor,
}: {
  id: string;
  rotulo: string;
  valor: string;
  erro: boolean;
  onValor: (t: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {rotulo}
      </label>
      <div className="relative">
        <Input
          id={id}
          inputMode="decimal"
          value={valor}
          onChange={(e) => onValor(e.target.value.replace(/[^\d,]/g, "").slice(0, 6))}
          aria-invalid={erro}
          className="h-10 w-28 pr-10"
        />
        <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">mm</span>
      </div>
    </div>
  );
}
