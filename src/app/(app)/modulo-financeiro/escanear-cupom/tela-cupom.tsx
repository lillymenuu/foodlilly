"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  CameraOff,
  ExternalLink,
  Image as IconeImagem,
  Keyboard,
  Landmark,
  LoaderCircle,
  Plus,
  Receipt,
  RotateCcw,
  ScanLine,
  Store,
} from "lucide-react";

import { Aviso } from "@/components/formulario";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { chaveFormatada, cnpjFormatado, lerCupom, type CupomLido } from "@/lib/nfce";
import { formatarMoeda } from "@/lib/numero-br";

import type { CategoriaFinanceira } from "../contas/tipos";
import { ModalLancamento } from "../gastos-recebimentos/modal-lancamento";
import type { ContaOpcao, FornecedorOpcao } from "../gastos-recebimentos/tipos";
import { consultarCupom, type Consulta } from "./actions";
import { lerQrDaFoto, lerQuadro } from "./leitor-qr";

export type CupomRecente = {
  id: string;
  data: string;
  valor: number;
  loja: string | null;
  descricao: string | null;
};

type Conferindo = {
  cupom: CupomLido;
  consulta: Extract<Consulta, { ok: true }> | null;
};

const dataBr = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const mesBr = (aaaaMm: string) => `${aaaaMm.slice(5, 7)}/${aaaaMm.slice(0, 4)}`;

export function TelaCupom({
  contas,
  categorias,
  fornecedores,
  recentes,
  hoje,
}: {
  contas: ContaOpcao[];
  categorias: CategoriaFinanceira[];
  fornecedores: FornecedorOpcao[];
  recentes: CupomRecente[];
  hoje: string;
}) {
  const [conferindo, setConferindo] = useState<Conferindo | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [lancando, setLancando] = useState(false);

  // Com Cache Components a página fica escondida (não desmonta): ao sair, volta ao começo.
  useLayoutEffect(
    () => () => {
      setConferindo(null);
      setLancando(false);
    },
    [],
  );

  const receber = useCallback(async (texto: string) => {
    const cupom = lerCupom(texto);
    if (!cupom) {
      notificar.erro(
        "Não é o QR Code de um cupom fiscal",
        "Aponte para o QR Code impresso no fim do cupom (NFC-e).",
      );
      return false;
    }
    setBuscando(true);
    const consulta = await consultarCupom(cupom.chave).catch(() => null);
    setBuscando(false);
    if (consulta && !consulta.ok) notificar.erro("Não foi possível conferir o cupom", consulta.mensagem);
    setConferindo({ cupom, consulta: consulta?.ok ? consulta : null });
    return true;
  }, []);

  if (!contas.length) {
    return (
      <section className="flex flex-col items-center gap-4 rounded-2xl bg-card px-5 py-16 text-center ring-1 ring-foreground/10">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
          <Landmark className="size-7" />
        </span>
        <h1 className="text-xl font-semibold">Cadastre uma conta primeiro</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          O cupom vira um gasto lançado em uma conta bancária ou no caixa do negócio.
        </p>
        <Button variant="highlight" size="lg" render={<Link href="/modulo-financeiro/contas" />}>
          <Plus data-icon="inline-start" />
          Cadastrar conta
        </Button>
      </section>
    );
  }

  const c = conferindo?.cupom;
  const dataInicial = c ? (c.data ?? (c.mes === hoje.slice(0, 7) ? hoje : `${c.mes}-01`)) : hoje;

  return (
    <>
      <section className="relative flex items-start gap-4 overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-primary-strong p-5 text-primary-foreground sm:p-6">
        <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-highlight/10" />
        <span className="relative flex size-12 shrink-0 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
          <ScanLine className="size-6" />
        </span>
        <div className="relative">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Escanear cupom</h1>
          <p className="mt-0.5 max-w-xl text-sm text-primary-foreground/85">
            Leia o QR Code do cupom fiscal e lance a compra como gasto, com a loja, a data e o número da nota.
          </p>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:items-start">
        {conferindo && c ? (
          <Conferir
            dados={conferindo}
            dataInicial={dataInicial}
            onLancar={() => setLancando(true)}
            onOutro={() => setConferindo(null)}
          />
        ) : (
          <Escanear buscando={buscando} onLido={receber} />
        )}
        <Recentes recentes={recentes} />
      </div>

      {lancando && c && (
        <ModalLancamento
          grupoInicial="variaveis"
          contas={contas}
          contaInicial={null}
          categorias={categorias}
          fornecedores={fornecedores}
          hoje={hoje}
          inicial={{
            valor: c.valor,
            data: dataInicial,
            pessoa: conferindo?.consulta?.loja ?? "",
            descricao: `${c.modelo === "65" ? "NFC-e" : "NF-e"} nº ${c.numero} · série ${c.serie}`,
            principalChave: "cmv",
            pago: true,
          }}
          cupom={{ chave: c.chave, cnpj: c.cnpj }}
          onFechar={() => setLancando(false)}
          onConcluido={(titulo, descricao) => {
            setLancando(false);
            setConferindo(null);
            notificar.sucesso(titulo === "Gasto adicionado" ? "Cupom lançado" : titulo, descricao);
          }}
        />
      )}
    </>
  );
}

/** Câmera ao vivo, foto do cupom ou chave digitada. */
function Escanear({
  buscando,
  onLido,
}: {
  buscando: boolean;
  onLido: (texto: string) => Promise<boolean>;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fluxo = useRef<MediaStream | null>(null);
  const ativo = useRef(false);
  const [camera, setCamera] = useState<"parada" | "abrindo" | "lendo" | "negada">("parada");
  const [digitar, setDigitar] = useState(false);
  const [chave, setChave] = useState("");
  const [lendoFoto, setLendoFoto] = useState(false);

  const parar = useCallback(() => {
    ativo.current = false;
    fluxo.current?.getTracks().forEach((t) => t.stop());
    fluxo.current = null;
    setCamera((c) => (c === "negada" ? c : "parada"));
  }, []);

  // Desliga a câmera ao sair da tela (ou ao esconder a página).
  useEffect(() => parar, [parar]);

  async function abrir() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamera("negada");
      return;
    }
    setCamera("abrindo");
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      fluxo.current = s;
      const v = video.current!;
      v.srcObject = s;
      await v.play();
      setCamera("lendo");
      ativo.current = true;
      void ler();
    } catch {
      parar();
      setCamera("negada");
    }
  }

  async function ler() {
    while (ativo.current) {
      const v = video.current;
      if (v && v.readyState >= 2 && canvas.current) {
        const texto = await lerQuadro(v, canvas.current).catch(() => null);
        if (texto && ativo.current) {
          navigator.vibrate?.(80);
          parar();
          const ok = await onLido(texto);
          if (!ok) void abrir();
          return;
        }
      }
      await new Promise((r) => setTimeout(r, 180));
    }
  }

  async function foto(arquivo: File | undefined) {
    if (!arquivo) return;
    parar();
    setLendoFoto(true);
    const texto = await lerQrDaFoto(arquivo).catch(() => null);
    setLendoFoto(false);
    if (!texto) {
      notificar.erro(
        "Não achamos o QR Code na foto",
        "Fotografe de perto, com o QR Code inteiro, nítido e bem iluminado. Ou digite a chave de acesso.",
      );
      return;
    }
    await onLido(texto);
  }

  const digitos = chave.replace(/\D/g, "");

  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5">
      <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-foreground sm:aspect-[4/3]">
        <video
          ref={video}
          muted
          playsInline
          aria-label="Câmera"
          className={camera === "lendo" ? "size-full object-cover" : "hidden"}
        />
        <canvas ref={canvas} className="hidden" />

        {camera === "lendo" && (
          <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative size-[62%] max-w-72 rounded-2xl shadow-[0_0_0_100vmax_rgb(0_0_0/0.45)]">
              {["top-0 left-0 border-t-4 border-l-4 rounded-tl-2xl", "top-0 right-0 border-t-4 border-r-4 rounded-tr-2xl", "bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl", "right-0 bottom-0 border-r-4 border-b-4 rounded-br-2xl"].map((p) => (
                <span key={p} className={`absolute size-8 border-highlight ${p}`} />
              ))}
              <span className="absolute inset-x-3 top-1/2 h-0.5 animate-pulse bg-highlight/80 motion-reduce:animate-none" />
            </div>
          </div>
        )}

        {camera !== "lendo" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-background">
            {buscando || lendoFoto ? (
              <>
                <LoaderCircle className="size-10 animate-spin" />
                <p className="text-sm text-background/85">{lendoFoto ? "Lendo a foto…" : "Conferindo o cupom…"}</p>
              </>
            ) : camera === "negada" ? (
              <>
                <CameraOff className="size-10 text-background/70" />
                <p className="max-w-xs text-sm text-background/85">
                  Não foi possível usar a câmera. Libere o acesso nas permissões do navegador, ou fotografe o cupom pelo botão abaixo.
                </p>
                <Button variant="highlight" onClick={abrir}>
                  Tentar de novo
                </Button>
              </>
            ) : (
              <>
                <span className="flex size-16 items-center justify-center rounded-2xl bg-background/10">
                  <ScanLine className="size-8" />
                </span>
                <p className="max-w-xs text-sm text-background/85">
                  Aponte a câmera para o <strong className="text-background">QR Code</strong> impresso no fim do cupom.
                </p>
                <Button variant="highlight" size="lg" className="h-11 px-6" onClick={abrir} disabled={camera === "abrindo"}>
                  {camera === "abrindo" ? <LoaderCircle className="animate-spin" data-icon="inline-start" /> : <Camera data-icon="inline-start" />}
                  Abrir câmera
                </Button>
              </>
            )}
          </div>
        )}

        {camera === "lendo" && (
          <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-4 pt-8 pb-4 text-center text-sm text-white">
            Centralize o QR Code no quadro. A leitura é automática.
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        {camera === "lendo" ? (
          <Button variant="outline" size="lg" className="col-span-2 h-11" onClick={parar}>
            <CameraOff data-icon="inline-start" />
            Fechar câmera
          </Button>
        ) : (
          <>
            <Button variant="outline" size="lg" className="h-11" render={<label />} nativeButton={false}>
              <IconeImagem data-icon="inline-start" />
              Usar uma foto
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  void foto(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </Button>
            <Button variant="outline" size="lg" className="h-11" aria-expanded={digitar} onClick={() => setDigitar((d) => !d)}>
              <Keyboard data-icon="inline-start" />
              Digitar a chave
            </Button>
          </>
        )}
      </div>

      {digitar && camera !== "lendo" && (
        <form
          noValidate
          className="flex flex-col gap-2 rounded-xl bg-muted/50 p-3 ring-1 ring-foreground/10"
          onSubmit={async (e) => {
            e.preventDefault();
            if (digitos.length !== 44) return;
            if (await onLido(digitos)) {
              setChave("");
              setDigitar(false);
            }
          }}
        >
          <label htmlFor="cupom-chave" className="text-sm font-medium">
            Chave de acesso
          </label>
          <p className="text-xs text-muted-foreground">Os 44 números impressos abaixo do QR Code.</p>
          <Input
            id="cupom-chave"
            inputMode="numeric"
            autoComplete="off"
            value={chaveFormatada(digitos)}
            onChange={(e) => setChave(e.target.value.replace(/\D/g, "").slice(0, 44))}
            placeholder="0000 0000 0000 0000 0000 0000 0000 0000 0000 0000 0000"
            className="h-11 bg-card font-mono text-sm tracking-tight"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs tabular-nums text-muted-foreground">{digitos.length}/44</span>
            <Button type="submit" disabled={digitos.length !== 44 || buscando}>
              {buscando && <LoaderCircle className="animate-spin" data-icon="inline-start" />}
              Continuar
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}

function Conferir({
  dados: { cupom: c, consulta },
  dataInicial,
  onLancar,
  onOutro,
}: {
  dados: Conferindo;
  dataInicial: string;
  onLancar: () => void;
  onOutro: () => void;
}) {
  const repetido = consulta?.repetido;
  const linhas: [string, React.ReactNode][] = [
    ["CNPJ", cnpjFormatado(c.cnpj)],
    ["Nota", `${c.modelo === "65" ? "NFC-e" : "NF-e"} nº ${c.numero} · série ${c.serie} · ${c.uf}`],
    ["Emissão", c.data ? dataBr(c.data) : `${mesBr(c.mes)} (confira o dia no cupom)`],
    [
      "Total",
      c.valor ? (
        <strong className="text-base tabular-nums">{formatarMoeda(c.valor)}</strong>
      ) : (
        <span className="text-muted-foreground">Não vem no QR Code: digite o total do cupom</span>
      ),
    ],
  ];
  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <Store className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-success">Cupom lido</p>
          <h2 className="text-lg leading-tight font-semibold">{consulta?.loja ?? "Loja do cupom"}</h2>
          {consulta && !consulta.fornecedorCadastrado && (
            <p className="text-xs text-muted-foreground">Será cadastrada nos fornecedores ao lançar.</p>
          )}
        </div>
      </div>

      <dl className="divide-y rounded-xl ring-1 ring-foreground/10">
        {linhas.map(([r, v]) => (
          <div key={r} className="flex items-baseline justify-between gap-3 px-3.5 py-2.5 text-sm">
            <dt className="shrink-0 text-muted-foreground">{r}</dt>
            <dd className="text-right">{v}</dd>
          </div>
        ))}
      </dl>

      {repetido ? (
        <Aviso tipo="erro">
          Este cupom já foi lançado em {dataBr(repetido.data)} ({formatarMoeda(repetido.valor)}).{" "}
          <Link href="/modulo-financeiro/gastos-recebimentos" className="font-medium underline underline-offset-2">
            Ver lançamentos
          </Link>
        </Aviso>
      ) : (
        <p className="text-xs text-muted-foreground">
          Ao lançar, você confere o valor, a data ({dataBr(dataInicial)}), a conta e a categoria antes de salvar.
        </p>
      )}

      <div className="flex flex-col gap-2">
        <Button size="lg" className="h-11" disabled={!!repetido} onClick={onLancar}>
          <Receipt data-icon="inline-start" />
          Lançar gasto
        </Button>
        <div className="grid grid-cols-2 gap-2">
          {c.url ? (
            <Button variant="outline" size="lg" className="h-11" render={<a href={c.url} target="_blank" rel="noopener noreferrer" />}>
              <ExternalLink data-icon="inline-start" />
              Ver na SEFAZ
            </Button>
          ) : (
            <span />
          )}
          <Button variant="outline" size="lg" className="h-11" onClick={onOutro}>
            <RotateCcw data-icon="inline-start" />
            Escanear outro
          </Button>
        </div>
      </div>
    </section>
  );
}

function Recentes({ recentes }: { recentes: CupomRecente[] }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-card p-5 ring-1 ring-foreground/10">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Cupons lançados</h2>
        <Link href="/modulo-financeiro/gastos-recebimentos" className="text-sm font-medium text-primary hover:underline">
          Ver gastos
        </Link>
      </div>
      {recentes.length ? (
        <ul className="divide-y">
          {recentes.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <Receipt className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{r.loja ?? "Loja"}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {dataBr(r.data)}
                  {r.descricao ? ` · ${r.descricao}` : ""}
                </p>
              </div>
              <span className="text-sm font-semibold tabular-nums">{formatarMoeda(r.valor)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Os cupons lançados por aqui aparecem nesta lista.
        </p>
      )}
    </section>
  );
}
