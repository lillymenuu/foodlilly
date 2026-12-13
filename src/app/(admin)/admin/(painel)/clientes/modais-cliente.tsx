"use client";

import { useState, useTransition } from "react";
import {
  CalendarPlus,
  CircleDollarSign,
  LoaderCircle,
  Minus,
  Plus,
  UserRound,
} from "lucide-react";
import { cn } from "cn";

import { CampoData } from "@/components/campo-data";
import { CampoModal } from "@/components/cadastro";
import { Aviso } from "@/components/formulario";
import { ModalCabecalho } from "@/components/modal-cabecalho";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { planoPorChave, PLANOS, type ChavePlano } from "@/config/planos";
import { paisPorCodigo } from "@/lib/cadastro";
import { formatarMoeda, mascaraMoeda, paraNumero, paraTexto } from "@/lib/numero-br";

import { estenderTeste, registrarPagamento } from "@/app/(admin)/admin/actions";
import { SeloSituacao } from "@/app/(admin)/admin/_componentes/selo-situacao";
import {
  dataCurta,
  dataHora,
  diaParaTexto,
  telefoneTexto,
  type Cliente,
  type PagamentoAdmin,
  vencimentoApos,
} from "@/app/(admin)/admin/tipos";

const hojeBR = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

function Rodape({
  salvando,
  rotulo,
  variante = "default",
}: {
  salvando: boolean;
  rotulo: string;
  variante?: "default" | "highlight";
}) {
  return (
    <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-2 border-t bg-muted px-5 py-4 sm:flex-row sm:px-6">
      <DialogClose
        render={<Button type="button" variant="outline" size="lg" className="h-11 sm:flex-1" />}
      >
        Cancelar
      </DialogClose>
      <Button type="submit" size="lg" variant={variante} disabled={salvando} className="h-11 sm:flex-1">
        {salvando && <LoaderCircle className="animate-spin" data-icon="inline-start" />}
        {salvando ? "Salvando..." : rotulo}
      </Button>
    </div>
  );
}

function Contador({
  id,
  valor,
  onValor,
  min,
  max,
  sufixo,
}: {
  id: string;
  valor: number;
  onValor: (v: number) => void;
  min: number;
  max: number;
  sufixo: (v: number) => string;
}) {
  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="icon-lg"
        aria-label="Diminuir"
        disabled={valor <= min}
        onClick={() => onValor(Math.max(min, valor - 1))}
      >
        <Minus />
      </Button>
      <Input
        id={id}
        inputMode="numeric"
        value={String(valor)}
        onChange={(e) => {
          const n = Number(e.target.value.replace(/\D/g, ""));
          onValor(Math.min(max, Math.max(min, n || min)));
        }}
        className="h-9 w-16 text-center tabular-nums"
      />
      <Button
        type="button"
        variant="outline"
        size="icon-lg"
        aria-label="Aumentar"
        disabled={valor >= max}
        onClick={() => onValor(Math.min(max, valor + 1))}
      >
        <Plus />
      </Button>
      <span className="text-sm text-muted-foreground">{sufixo(valor)}</span>
    </div>
  );
}

// ------------------------------------------------------------------ Registrar pagamento

export function ModalPagamento({
  cliente,
  onFechar,
}: {
  cliente: Cliente;
  onFechar: () => void;
}) {
  const [plano, setPlano] = useState<ChavePlano>(cliente.plano);
  const [meses, setMeses] = useState(1);
  const [valor, setValor] = useState(paraTexto(planoPorChave(cliente.plano).preco, 2));
  const [pagoEm, setPagoEm] = useState(hojeBR());
  const [observacao, setObservacao] = useState("");
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();

  const agora = new Date();
  const base = cliente.pagoAte && new Date(cliente.pagoAte) > agora ? new Date(cliente.pagoAte) : agora;
  const novoVencimento = vencimentoApos(base, meses);

  const trocarPlano = (p: ChavePlano, m = meses) => {
    setPlano(p);
    setValor(paraTexto(planoPorChave(p).preco * m, 2));
  };

  function enviar() {
    const v = paraNumero(valor);
    if (!v || Number.isNaN(v)) return setErro("Informe o valor recebido.");
    setErro(undefined);
    iniciar(async () => {
      const r = await registrarPagamento({
        negocioId: cliente.negocioId,
        plano,
        valor: v,
        meses,
        pagoEm,
        observacao: observacao || undefined,
      });
      if (!r.ok) return setErro(r.mensagem);
      notificar.sucesso("Pagamento registrado", `${cliente.nome}: ${r.mensagem}`);
      onFechar();
    });
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-lg">
        <ModalCabecalho
          tipo="novo"
          icone={CircleDollarSign}
          titulo="Registrar pagamento"
          descricao={`Libera o acesso de ${cliente.nome} depois de conferir o comprovante do Pix.`}
        />
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!salvando) enviar();
          }}
        >
          <div className="flex flex-col gap-5 p-5 sm:p-6">
            {erro && <Aviso tipo="erro">{erro}</Aviso>}

            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1.5 text-sm font-medium">Plano</legend>
              <div className="grid grid-cols-2 gap-2">
                {PLANOS.map((p) => (
                  <button
                    key={p.chave}
                    type="button"
                    aria-pressed={plano === p.chave}
                    onClick={() => trocarPlano(p.chave)}
                    className={cn(
                      "flex flex-col items-start rounded-xl px-3 py-2.5 text-left ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      plano === p.chave
                        ? "bg-primary text-primary-foreground ring-primary"
                        : "ring-foreground/15 hover:bg-muted",
                    )}
                  >
                    <span className="text-sm font-semibold">{p.nome}</span>
                    <span className={cn("text-xs", plano === p.chave ? "text-primary-foreground/85" : "text-muted-foreground")}>
                      {formatarMoeda(p.preco)}/mês
                    </span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="grid gap-5 sm:grid-cols-2">
              <CampoModal id="pg-meses" rotulo="Meses pagos">
                <Contador
                  id="pg-meses"
                  valor={meses}
                  min={1}
                  max={24}
                  onValor={(m) => {
                    setMeses(m);
                    setValor(paraTexto(planoPorChave(plano).preco * m, 2));
                  }}
                  sufixo={(m) => (m === 1 ? "mês" : "meses")}
                />
              </CampoModal>
              <CampoModal id="pg-valor" rotulo="Valor recebido">
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                    R$
                  </span>
                  <Input
                    id="pg-valor"
                    inputMode="numeric"
                    value={valor}
                    onChange={(e) => setValor(mascaraMoeda(e.target.value))}
                    className="h-9 pl-9 tabular-nums"
                  />
                </div>
              </CampoModal>
            </div>

            <CampoModal id="pg-data" rotulo="Data do pagamento" descricao="A data que aparece no comprovante.">
              <CampoData
                id="pg-data"
                value={pagoEm}
                max={hojeBR()}
                onChange={(e) => setPagoEm(e.target.value)}
                className="h-9"
              />
            </CampoModal>

            <CampoModal id="pg-obs" rotulo="Observação (opcional)">
              <Input
                id="pg-obs"
                value={observacao}
                maxLength={500}
                onChange={(e) => setObservacao(e.target.value)}
                placeholder="Ex.: comprovante recebido pelo WhatsApp"
                className="h-9"
              />
            </CampoModal>

            <p className="rounded-xl bg-primary-soft px-4 py-3 text-sm text-primary">
              Acesso liberado até{" "}
              <strong>{dataCurta(novoVencimento.toISOString())}</strong>
              {cliente.pagoAte && new Date(cliente.pagoAte) > agora
                ? " (somado ao plano que ainda está em dia)."
                : "."}
            </p>
          </div>
          <Rodape salvando={salvando} rotulo="Liberar acesso" variante="highlight" />
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ------------------------------------------------------------------ Estender teste

const OPCOES_DIAS = [3, 7, 15, 30];

export function ModalTeste({
  cliente,
  onFechar,
}: {
  cliente: Cliente;
  onFechar: () => void;
}) {
  const [dias, setDias] = useState(7);
  const [erro, setErro] = useState<string>();
  const [salvando, iniciar] = useTransition();

  const agora = new Date();
  const base = cliente.testeAte && new Date(cliente.testeAte) > agora ? new Date(cliente.testeAte) : agora;
  const novoFim = new Date(base.getTime() + dias * 86_400_000);

  function enviar() {
    iniciar(async () => {
      const r = await estenderTeste({ negocioId: cliente.negocioId, dias });
      if (!r.ok) return setErro(r.mensagem);
      notificar.sucesso("Teste estendido", `${cliente.nome}: ${r.mensagem}`);
      onFechar();
    });
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-md"
      >
        <ModalCabecalho
          tipo="editar"
          icone={CalendarPlus}
          titulo="Estender teste grátis"
          descricao={`Mais dias de teste para ${cliente.nome}.`}
        />
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!salvando) enviar();
          }}
        >
          <div className="flex flex-col gap-5 p-5 sm:p-6">
            {erro && <Aviso tipo="erro">{erro}</Aviso>}
            <div className="flex flex-wrap gap-2">
              {OPCOES_DIAS.map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={dias === d}
                  onClick={() => setDias(d)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    dias === d
                      ? "bg-primary text-primary-foreground ring-primary"
                      : "ring-foreground/15 hover:bg-muted",
                  )}
                >
                  +{d} dias
                </button>
              ))}
            </div>
            <CampoModal id="teste-dias" rotulo="Dias a mais">
              <Contador
                id="teste-dias"
                valor={dias}
                min={1}
                max={90}
                onValor={setDias}
                sufixo={(d) => (d === 1 ? "dia" : "dias")}
              />
            </CampoModal>
            <p className="rounded-xl bg-primary-soft px-4 py-3 text-sm text-primary">
              {cliente.testeAte && new Date(cliente.testeAte) > agora
                ? `O teste ia até ${dataCurta(cliente.testeAte)}. `
                : "O teste já tinha acabado: os dias contam a partir de hoje. "}
              Novo fim: <strong>{dataCurta(novoFim.toISOString())}</strong>.
            </p>
            {(cliente.situacao === "bloqueado" || cliente.situacao === "pago" || cliente.situacao === "isento") && (
              <Aviso tipo="info">
                {cliente.situacao === "bloqueado"
                  ? "O cliente está bloqueado: o teste só vale depois de liberar o acesso."
                  : "O cliente já tem acesso pelo plano ou pela isenção; o teste só conta se isso acabar."}
              </Aviso>
            )}
          </div>
          <Rodape salvando={salvando} rotulo="Estender teste" />
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ------------------------------------------------------------------ Detalhes

export function ModalDetalhes({
  cliente,
  pagamentos,
  onFechar,
}: {
  cliente: Cliente;
  pagamentos: PagamentoAdmin[];
  onFechar: () => void;
}) {
  const linhas: [string, string][] = [
    ["E-mail", cliente.email],
    ["Telefone", telefoneTexto(cliente.telefone, cliente.pais) || "–"],
    ["País", paisPorCodigo(cliente.pais).nome],
    ["Negócio", cliente.negocioNome ?? "–"],
    ["Cadastro", dataHora(cliente.cadastroEm)],
    ["Plano escolhido", planoPorChave(cliente.plano).nome],
    ["Teste grátis até", cliente.testeAte ? dataCurta(cliente.testeAte) : "–"],
    ["Plano pago até", cliente.pagoAte ? dataCurta(cliente.pagoAte) : "–"],
    ["Total pago", formatarMoeda(cliente.totalPago)],
  ];
  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-lg">
        <ModalCabecalho tipo="editar" icone={UserRound} titulo={cliente.nome} descricao="Dados do cliente e pagamentos." />
        <div className="flex flex-col gap-5 p-5 sm:p-6">
          <SeloSituacao cliente={cliente} />
          <dl className="grid gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
            {linhas.map(([r, v]) => (
              <div key={r} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{r}</dt>
                <dd className="truncate font-medium" title={v}>
                  {v}
                </dd>
              </div>
            ))}
          </dl>
          <div>
            <h3 className="mb-2 text-sm font-semibold">Pagamentos</h3>
            {pagamentos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum pagamento registrado.</p>
            ) : (
              <ul className="divide-y rounded-xl ring-1 ring-foreground/10">
                {pagamentos.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                    <span>
                      <span className="font-medium">{diaParaTexto(p.pagoEm)}</span>
                      <span className="block text-xs text-muted-foreground">
                        {planoPorChave(p.plano).nome} · {p.meses} {p.meses === 1 ? "mês" : "meses"} · até{" "}
                        {dataCurta(p.acessoAte)}
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums">{formatarMoeda(p.valor)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
