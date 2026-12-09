"use client";

import { useRef, useState } from "react";
import { Check, Copy, MessageCircle, QrCode } from "lucide-react";

import { CartoesPlanos } from "@/components/cartoes-planos";
import { Aviso } from "@/components/formulario";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { planoPorChave, type ChavePlano } from "@/config/planos";
import { formatarMoeda } from "@/lib/numero-br";

export type DadosPix = {
  chave: string | null;
  tipo: string | null;
  recebedor: string | null;
  /** Só dígitos, com DDI. */
  whatsapp: string | null;
};

const TIPOS: Record<string, string> = {
  cpf: "CPF",
  cnpj: "CNPJ",
  email: "E-mail",
  telefone: "Telefone",
  aleatoria: "Chave aleatória",
};

const linkZap = (numero: string, texto: string) =>
  `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;

/**
 * Pagamento manual por Pix: o cliente escolhe o plano, copia a chave, paga no
 * banco e manda o comprovante pelo WhatsApp. O SuperAdmin libera o acesso.
 */
export function PagamentoPix({
  planoInicial,
  pix,
  cliente,
}: {
  planoInicial: ChavePlano;
  pix: DadosPix;
  cliente: { nome: string; email: string };
}) {
  const [plano, setPlano] = useState<ChavePlano>(planoInicial);
  const [copiado, setCopiado] = useState(false);
  const pixRef = useRef<HTMLElement>(null);
  const p = planoPorChave(plano);

  const mensagem = [
    "Olá! Fiz o Pix da assinatura do foodlilly.",
    `Plano: ${p.nome} (${formatarMoeda(p.preco)}/mês)`,
    `Nome: ${cliente.nome}`,
    `E-mail da conta: ${cliente.email}`,
    "Segue o comprovante:",
  ].join("\n");

  async function copiar() {
    if (!pix.chave) return;
    try {
      await navigator.clipboard.writeText(pix.chave);
      setCopiado(true);
      notificar.sucesso("Chave Pix copiada", "Cole no app do seu banco, na opção Pix.");
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      notificar.erro("Não foi possível copiar", "Selecione a chave e copie manualmente.");
    }
  }

  return (
    <>
      <div>
        <h2 className="text-lg font-semibold">Planos</h2>
        <p className="text-sm text-muted-foreground">Pagamento mensal por Pix. Sem fidelidade.</p>
      </div>
      <CartoesPlanos
        atual={plano}
        acao={(chave) => ({
          rotulo: chave === plano ? "Plano escolhido: pagar abaixo" : "Escolher este plano",
          onClick: () => {
            setPlano(chave);
            pixRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          },
        })}
      />

      <section
        ref={pixRef}
        aria-labelledby="titulo-pix"
        className="scroll-mt-20 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 sm:p-7"
      >
        <div className="flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-highlight-soft text-highlight-foreground">
            <QrCode className="size-5" />
          </span>
          <div>
            <h2 id="titulo-pix" className="text-lg font-semibold">
              Pagar com Pix
            </h2>
            <p className="text-sm text-muted-foreground">
              {p.nome}: <strong className="text-foreground">{formatarMoeda(p.preco)}</strong> por mês
            </p>
          </div>
        </div>

        {!pix.chave ? (
          <div className="mt-5 flex flex-col gap-3">
            <Aviso tipo="info">
              O pagamento por Pix está sendo configurado. Fale com a gente para assinar.
            </Aviso>
            {pix.whatsapp && (
              <BotaoZap href={linkZap(pix.whatsapp, `Olá! Quero assinar o foodlilly (plano ${p.nome}). Meu e-mail: ${cliente.email}`)}>
                Falar pelo WhatsApp
              </BotaoZap>
            )}
          </div>
        ) : (
          <ol className="mt-6 flex flex-col gap-6">
            <Passo n={1} titulo="Copie a chave Pix">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
                <div className="min-w-0 flex-1 rounded-xl bg-muted px-4 py-3">
                  <p className="text-xs text-muted-foreground">
                    {pix.tipo ? (TIPOS[pix.tipo] ?? "Chave") : "Chave"}
                  </p>
                  <p className="font-mono text-sm font-semibold break-all select-all">{pix.chave}</p>
                </div>
                <Button variant="highlight" size="lg" onClick={copiar} className="h-auto min-h-11 sm:px-6">
                  {copiado ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
                  {copiado ? "Copiada" : "Copiar chave"}
                </Button>
              </div>
              {pix.recebedor && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Confira no banco o nome de quem recebe: <strong className="text-foreground">{pix.recebedor}</strong>
                </p>
              )}
            </Passo>
            <Passo n={2} titulo="Pague pelo app do seu banco">
              <p className="text-sm text-muted-foreground">
                Na área Pix, escolha <strong className="text-foreground">Pagar com chave</strong>, cole a chave e
                informe o valor de <strong className="text-foreground">{formatarMoeda(p.preco)}</strong>.
              </p>
            </Passo>
            <Passo n={3} titulo="Envie o comprovante pelo WhatsApp">
              {pix.whatsapp ? (
                <>
                  <BotaoZap href={linkZap(pix.whatsapp, mensagem)}>Enviar comprovante</BotaoZap>
                  <p className="mt-2 text-sm text-muted-foreground">
                    A mensagem já vai com o plano e o seu e-mail. É só anexar o comprovante.
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  O número para envio do comprovante ainda não foi configurado.
                </p>
              )}
            </Passo>
            <Passo n={4} titulo="Pronto!">
              <p className="text-sm text-muted-foreground">
                Assim que conferirmos o pagamento, seu acesso é liberado por mais um mês. Seus dados continuam
                guardados.
              </p>
            </Passo>
          </ol>
        )}
      </section>
    </>
  );
}

function Passo({ n, titulo, children }: { n: number; titulo: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-4">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
        {n}
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <h3 className="mb-2 font-medium">{titulo}</h3>
        {children}
      </div>
    </li>
  );
}

export function BotaoZap({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-success px-5 text-sm font-semibold text-white transition-colors hover:bg-success/90 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <MessageCircle className="size-4" />
      {children}
    </a>
  );
}
