"use client";

import { useState, useTransition } from "react";
import { History, Package, Printer, Settings2, Tag, type LucideIcon } from "lucide-react";
import { cn } from "cn";

import { notificar } from "@/components/notificacoes";
import { plural } from "@/lib/texto";

import { AbaConfig } from "./aba-config";
import { AbaHistorico } from "./aba-historico";
import { AbaNova } from "./aba-nova";
import { AbaProdutos } from "./aba-produtos";
import { registrarEmissao } from "./actions";
import { desenhoDoItem, totalEtiquetas, type ItemFila } from "./fila";
import { abrirAbaImpressao, imprimirEtiquetas } from "./pdf-etiquetas";
import { caminhoRastreio, semPrazo, type DadosEtiquetas, type EtiquetaEmitida } from "./tipos";

type Aba = "nova" | "produtos" | "historico" | "config";

export function TelaEtiquetas(dados: DadosEtiquetas) {
  const [aba, setAba] = useState<Aba>("nova");
  const [fila, setFila] = useState<ItemFila[]>([]);
  const [pedidoProduto, setPedidoProduto] = useState<{ id: string; vez: number } | null>(null);
  const [imprimindo, iniciar] = useTransition();
  const pendentes = dados.produtos.filter(semPrazo).length;

  function imprimir() {
    if (!fila.length || imprimindo) return;
    const abaImpressao = abrirAbaImpressao();
    const itens = fila;
    iniciar(async () => {
      const novos = itens.filter((i) => i.tipo === "validade" && !i.emitidaId);
      const ids = new Map<string, string>();
      if (novos.length) {
        const r = await registrarEmissao(
          novos.map((i) => ({
            produtoId: i.produtoId,
            nome: i.nome,
            conservacao: i.conservacao,
            manipuladoEm: i.manipuladoEm,
            validadeEm: i.validadeEm,
            responsavel: i.responsavel,
            lote: i.lote,
            quantidade: i.quantidade,
            instrucao: i.instrucao,
            copias: i.copias,
          })),
        );
        if (!r.ok) {
          abaImpressao?.close();
          notificar.erro("Não foi possível imprimir", r.mensagem);
          return;
        }
        novos.forEach((i, n) => ids.set(i.chave, r.ids[n]));
      }
      const origem = window.location.origin;
      const desenhos = itens.flatMap((i) => {
        const id = i.emitidaId ?? ids.get(i.chave);
        const qr = id && dados.config.campos.qr ? `${origem}${caminhoRastreio(id)}` : null;
        return Array.from({ length: i.copias }, () => desenhoDoItem(i, dados.config, qr));
      });
      try {
        await imprimirEtiquetas(desenhos, dados.config, abaImpressao);
        setFila((atual) => atual.filter((i) => !itens.includes(i)));
        const n = totalEtiquetas(itens);
        notificar.sucesso(
          `${plural(n, "etiqueta enviada", "etiquetas enviadas")} para impressão`,
          novos.length ? "Elas também ficaram no Histórico." : undefined,
        );
      } catch {
        abaImpressao?.close();
        notificar.erro("Não foi possível gerar as etiquetas", "Tente novamente.");
      }
    });
  }

  function reimprimir(e: EtiquetaEmitida) {
    setFila((atual) => [
      ...atual,
      {
        chave: crypto.randomUUID(),
        tipo: "validade",
        produtoId: e.produtoId,
        emitidaId: e.id,
        nome: e.nome,
        conservacao: e.conservacao,
        manipuladoEm: e.manipuladoEm,
        validadeEm: e.validadeEm,
        responsavel: e.responsavel,
        lote: e.lote,
        quantidade: e.quantidade,
        instrucao: e.instrucao,
        copias: e.copias,
      },
    ]);
    setAba("nova");
    notificar.sucesso("Adicionada à fila", `${e.nome}: confira e imprima.`);
  }

  const abas: [Aba, string, LucideIcon, number | null][] = [
    ["nova", "Nova etiqueta", Tag, null],
    ["produtos", "Produtos", Package, pendentes || null],
    ["historico", "Histórico", History, null],
    ["config", "Configurações", Settings2, null],
  ];

  return (
    <>
      <section className="flex flex-col gap-5 rounded-2xl bg-primary p-5 text-primary-foreground sm:p-6">
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-highlight text-highlight-foreground">
            <Printer className="size-6" />
          </span>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Etiquetas</h1>
            <p className="mt-0.5 max-w-2xl text-sm text-primary-foreground/85">
              Etiquetas de validade para a impressora térmica: escolha o produto, confira a prévia e imprima. Cada
              etiqueta fica no histórico, com QR para consultar.
            </p>
          </div>
        </div>
        <div
          role="tablist"
          aria-label="Etiquetas"
          className="grid grid-cols-2 gap-1 rounded-xl bg-white/10 p-1 ring-1 ring-white/15 sm:flex sm:self-start"
        >
          {abas.map(([valor, rotulo, Icone, n]) => (
            <button
              key={valor}
              type="button"
              role="tab"
              aria-selected={aba === valor}
              onClick={() => setAba(valor)}
              className={cn(
                "flex min-h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none",
                aba === valor ? "bg-white text-primary shadow-sm" : "text-primary-foreground/85 hover:bg-white/10",
              )}
            >
              <Icone className="size-4" />
              {rotulo}
              {n != null && (
                <span
                  className="rounded-full bg-highlight px-1.5 text-xs font-semibold text-highlight-foreground tabular-nums"
                  title={`${plural(n, "produto", "produtos")} sem validade padrão`}
                >
                  {n}
                </span>
              )}
            </button>
          ))}
        </div>
      </section>

      <div hidden={aba !== "nova"}>
        <AbaNova
          dados={dados}
          fila={fila}
          setFila={setFila}
          imprimindo={imprimindo}
          onImprimir={imprimir}
          pedidoProduto={pedidoProduto}
          onVerProdutos={() => setAba("produtos")}
          onVerConfig={() => setAba("config")}
        />
      </div>
      <div hidden={aba !== "produtos"}>
        <AbaProdutos
          dados={dados}
          onUsar={(id) => {
            setPedidoProduto((p) => ({ id, vez: (p?.vez ?? 0) + 1 }));
            setAba("nova");
          }}
        />
      </div>
      <div hidden={aba !== "historico"}>
        <AbaHistorico historico={dados.historico} onReimprimir={reimprimir} />
      </div>
      <div hidden={aba !== "config"}>
        <AbaConfig config={dados.config} />
      </div>
    </>
  );
}
