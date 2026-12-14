"use client";

import { useState, useTransition } from "react";
import { LoaderCircle, MapPin, Plus, Sparkles, Trash2, UserPlus } from "lucide-react";
import { cn } from "cn";

import { CampoModal, ModalFormulario } from "@/components/cadastro";
import { SelectNativo } from "@/components/cadastro/select-nativo";
import { CampoData } from "@/components/campo-data";
import { notificar } from "@/components/notificacoes";
import { Input } from "@/components/ui/input";
import { formatarMoeda, mascaraMilhar, mascaraMoeda, paraNumero, paraTexto } from "@/lib/numero-br";

import { salvarEncomenda, type DadosEncomenda } from "./actions";
import {
  bairroPorNome,
  coordenadas,
  distanciaKm,
  taxaPorDistancia,
  type ContextoEntrega,
} from "./entregas";
import { geocodificar } from "./geo";
import { FORMAS } from "../../modulo-financeiro/gastos-recebimentos/tipos";
import { classeTextarea, ModalCliente } from "./modal-cliente";
import {
  LIMITES,
  PRODUCAO,
  totais,
  type Cliente,
  type DescontoTipo,
  type Encomenda,
  type EnderecoPartes,
  type FormaPagamento,
  type Producao,
  type ProdutoCatalogo,
  type TipoEntrega,
} from "./tipos";

type ItemTexto = { fichaId: string | null; nome: string; quantidade: string; preco: string };

const LIVRE = "";
const moeda = (v: number) => (v ? paraTexto(v, 2) : "");
const num = (t: string) => {
  const n = paraNumero(t);
  return n == null || Number.isNaN(n) ? 0 : n;
};

/** Máscara HH:MM ao digitar. */
const mascaraHora = (t: string) => {
  const d = t.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d;
};

export function ModalEncomenda({
  encomenda: e,
  clientes,
  catalogo,
  entrega,
  hoje,
  dataInicial,
  onFechar,
  onSalva,
}: {
  encomenda?: Encomenda;
  clientes: Cliente[];
  catalogo: ProdutoCatalogo[];
  entrega: ContextoEntrega;
  hoje: string;
  /** Data de entrega sugerida (nova encomenda). */
  dataInicial?: string;
  onFechar: () => void;
  onSalva: (titulo: string, descricao: string) => void;
}) {
  const [clienteId, setClienteId] = useState(e?.clienteId ?? "");
  const [criados, setCriados] = useState<{ id: string; nome: string; partes: EnderecoPartes | null }[]>([]);
  const [novoCliente, setNovoCliente] = useState(false);
  const [dataPedido, setDataPedido] = useState(e?.dataPedido ?? hoje);
  const [dataEntrega, setDataEntrega] = useState(e?.dataEntrega ?? dataInicial ?? "");
  const [hora, setHora] = useState(e?.horaEntrega ?? "");
  const [tipo, setTipo] = useState<TipoEntrega | "">(e?.tipoEntrega ?? "");
  const [endereco, setEndereco] = useState(e?.endereco ?? "");
  const [entregadorId, setEntregadorId] = useState(e?.entregadorId ?? "");
  const [bairroId, setBairroId] = useState(e?.bairroId ?? "");
  /** Coordenadas buscadas na hora (cliente sem coordenadas gravadas). */
  const [buscadas, setBuscadas] = useState<{ clienteId: string; lat: number; lon: number } | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [semLocal, setSemLocal] = useState(false);
  const [producao, setProducao] = useState<Producao>(e?.producao ?? "aguardando");
  const [itens, setItens] = useState<ItemTexto[]>(
    e?.itens.length
      ? e.itens.map((i) => ({ fichaId: i.fichaId, nome: i.nome, quantidade: paraTexto(i.quantidade), preco: moeda(i.precoUnitario) }))
      : [{ fichaId: null, nome: "", quantidade: "1", preco: "" }],
  );
  const [taxa, setTaxa] = useState(moeda(e?.taxaEntrega ?? 0));
  const [desconto, setDesconto] = useState(e?.desconto ? (e.descontoTipo === "percentual" ? paraTexto(e.desconto) : moeda(e.desconto)) : "");
  const [descontoTipo, setDescontoTipo] = useState<DescontoTipo>(e?.descontoTipo ?? "valor");
  const [recebido, setRecebido] = useState(moeda(e?.valorRecebido ?? 0));
  const [forma, setForma] = useState<FormaPagamento | "">(e?.formaPagamento ?? "");
  const [obsCliente, setObsCliente] = useState(e?.obsCliente ?? "");
  const [obsInterna, setObsInterna] = useState(e?.obsInterna ?? "");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvando, iniciar] = useTransition();

  const opcoesClientes = [
    ...clientes.map((c) => ({ id: c.id, nome: c.nome })),
    ...criados.filter((c) => !clientes.some((x) => x.id === c.id)),
  ].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

  const conta = totais({
    itens: itens.map((i) => ({ quantidade: num(i.quantidade), precoUnitario: num(i.preco) })),
    taxaEntrega: num(taxa),
    desconto: num(desconto),
    descontoTipo,
  });
  const recebidoNum = num(recebido);

  // ---- Entrega: entregador, bairro e taxa sugerida
  const { config } = entrega;
  const partesDo = (id: string) => clientes.find((x) => x.id === id)?.enderecoPartes ?? criados.find((x) => x.id === id)?.partes ?? null;
  const origem = coordenadas(config.origem);
  const destino = coordenadas(partesDo(clienteId)) ?? (buscadas?.clienteId === clienteId ? buscadas : null);
  const km = origem && destino ? distanciaKm(origem, destino) : null;
  const opcoesEntregadores = entrega.entregadores.filter((x) => x.ativo || x.id === entregadorId);

  /** Taxa calculada pela forma de cobrança do negócio (null = sem sugestão). */
  function sugestao(bId: string, distancia: number | null): { valor: number; texto: string } | null {
    if (config.modo === "fixa") return { valor: config.taxaFixa, texto: "taxa fixa" };
    if (config.modo === "bairro") {
      const b = entrega.bairros.find((x) => x.id === bId);
      return b ? { valor: b.taxa, texto: `bairro ${b.nome}` } : null;
    }
    if (config.modo === "distancia" && distancia != null) {
      const t = taxaPorDistancia(config, distancia);
      return t == null ? null : { valor: t, texto: `≈ ${paraTexto(distancia, 1)} km em linha reta` };
    }
    return null;
  }
  const sug = tipo === "entrega" ? sugestao(bairroId, km) : null;
  const foraDasFaixas = tipo === "entrega" && config.modo === "distancia" && km != null && !sug;

  /** Preenche a taxa com a sugestão se o campo estiver vazio (não troca o que foi digitado). */
  function preencherTaxa(s: { valor: number } | null) {
    if (s && !num(taxa)) setTaxa(moeda(s.valor));
  }

  function escolherTipo(t: TipoEntrega | "") {
    setTipo(t);
    if (t === "entrega") {
      const b = bairroId || bairroPorNome(entrega.bairros, partesDo(clienteId)?.bairro)?.id || "";
      if (b !== bairroId) setBairroId(b);
      preencherTaxa(sugestao(b, km));
    }
  }

  function escolherCliente(id: string, partes?: EnderecoPartes | null) {
    setClienteId(id);
    setSemLocal(false);
    const c = clientes.find((x) => x.id === id);
    if (c?.endereco && !endereco) setEndereco(c.endereco);
    const p = partes ?? partesDo(id);
    const b = bairroPorNome(entrega.bairros, p?.bairro)?.id;
    if (b && !bairroId) setBairroId(b);
    const dest = coordenadas(p);
    if (tipo === "entrega") preencherTaxa(sugestao(b ?? bairroId, origem && dest ? distanciaKm(origem, dest) : null));
  }

  async function calcularDistancia() {
    const p = partesDo(clienteId);
    if (!p) return;
    setBuscando(true);
    const c = await geocodificar(p);
    setBuscando(false);
    if (!c) return setSemLocal(true);
    setBuscadas({ clienteId, ...c });
    if (origem) preencherTaxa(sugestao(bairroId, distanciaKm(origem, c)));
  }

  function mudarItem(i: number, novo: Partial<ItemTexto>) {
    setItens((l) => l.map((x, j) => (j === i ? { ...x, ...novo } : x)));
    setErros((x) => ({ ...x, itens: "" }));
  }

  function escolherProduto(i: number, fichaId: string) {
    if (fichaId === LIVRE) return mudarItem(i, { fichaId: null });
    const p = catalogo.find((c) => c.id === fichaId);
    mudarItem(i, { fichaId, nome: p?.nome ?? "", preco: p?.preco ? moeda(p.preco) : itens[i].preco });
  }

  function enviar() {
    const er: Record<string, string> = {};
    if (!dataEntrega) er.dataEntrega = "Informe a data de entrega.";
    if (hora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) er.horaEntrega = "Hora inválida (ex.: 14:30).";
    const validos = itens.filter((i) => i.nome.trim() || num(i.preco));
    if (!validos.length) er.itens = "Adicione pelo menos um item.";
    else if (validos.some((i) => !i.nome.trim() || num(i.quantidade) <= 0)) er.itens = "Cada item precisa do nome e da quantidade.";
    if (descontoTipo === "percentual" && num(desconto) > 100) er.desconto = "Desconto de até 100%.";
    if (recebidoNum > conta.total + 0.005) er.valorRecebido = "O valor recebido passa do total.";
    if (Object.keys(er).length) {
      setErros(er);
      setErroGeral("Confira os campos destacados.");
      return;
    }
    const dados: DadosEncomenda = {
      clienteId,
      dataPedido,
      dataEntrega,
      horaEntrega: hora,
      tipoEntrega: tipo,
      endereco: endereco.trim(),
      entregadorId: tipo === "entrega" ? entregadorId : "",
      bairroId: tipo === "entrega" ? bairroId : "",
      producao,
      itens: validos.map((i) => ({ fichaId: i.fichaId, nome: i.nome.trim(), quantidade: num(i.quantidade), precoUnitario: num(i.preco) })),
      taxaEntrega: num(taxa),
      desconto: num(desconto),
      descontoTipo,
      valorRecebido: recebidoNum,
      formaPagamento: recebidoNum > 0 ? forma : "",
      obsCliente: obsCliente.trim(),
      obsInterna: obsInterna.trim(),
    };
    iniciar(async () => {
      const r = await salvarEncomenda(dados, e?.id);
      if (r.ok && r.aviso) notificar.info("Financeiro", r.aviso);
      if (r.ok) onSalva(e ? "Encomenda atualizada" : `Encomenda #${r.numero} criada`, formatarMoeda(conta.total));
      else {
        setErros(r.erros ?? {});
        setErroGeral(r.mensagem);
      }
    });
  }

  return (
    <>
      <ModalFormulario
        editando={!!e}
        item="encomenda"
        genero="f"
        largo
        subtitulo={e ? `#${e.numero}${e.clienteNome ? ` · ${e.clienteNome}` : ""}` : undefined}
        descricaoNovo="Cliente, data de entrega, itens e pagamento."
        salvando={salvando}
        erroGeral={erroGeral}
        onFechar={onFechar}
        onEnviar={enviar}
      >
        <CampoModal id="enc-cliente" rotulo="Cliente" erro={erros.clienteId}>
          <div className="flex gap-2">
            <div className="min-w-0 flex-1">
              <SelectNativo id="enc-cliente" value={clienteId} onChange={(ev) => escolherCliente(ev.target.value)}>
                <option value="">Sem cliente</option>
                {opcoesClientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </SelectNativo>
            </div>
            <button
              type="button"
              onClick={() => setNovoCliente(true)}
              aria-label="Cadastrar cliente"
              title="Cadastrar cliente"
              className="flex size-10 shrink-0 items-center justify-center rounded-lg text-primary ring-1 ring-foreground/15 hover:bg-primary-soft"
            >
              <UserPlus className="size-4" />
            </button>
          </div>
        </CampoModal>

        <div className="grid grid-cols-2 gap-4">
          <CampoModal id="enc-pedido" rotulo="Data do pedido">
            <CampoData id="enc-pedido" value={dataPedido} onChange={(ev) => setDataPedido(ev.target.value || hoje)} />
          </CampoModal>
          <CampoModal id="enc-entrega" rotulo="Data de entrega *" erro={erros.dataEntrega}>
            <CampoData id="enc-entrega" value={dataEntrega} aria-invalid={!!erros.dataEntrega} onChange={(ev) => (setDataEntrega(ev.target.value), setErros((x) => ({ ...x, dataEntrega: "" })))} />
          </CampoModal>
          <CampoModal id="enc-hora" rotulo="Hora" erro={erros.horaEntrega}>
            <Input id="enc-hora" inputMode="numeric" value={hora} placeholder="--:--" aria-invalid={!!erros.horaEntrega} onChange={(ev) => setHora(mascaraHora(ev.target.value))} className="h-10" />
          </CampoModal>
          <CampoModal id="enc-tipo" rotulo="Tipo de entrega">
            <SelectNativo id="enc-tipo" value={tipo} onChange={(ev) => escolherTipo(ev.target.value as TipoEntrega | "")}>
              <option value="">Não definido</option>
              <option value="retirada">Retirada</option>
              <option value="entrega">Entrega</option>
            </SelectNativo>
          </CampoModal>
        </div>
        {tipo === "entrega" && (
          <CampoModal id="enc-end" rotulo="Endereço de entrega">
            <Input id="enc-end" value={endereco} maxLength={300} placeholder="Rua, número, bairro" onChange={(ev) => setEndereco(ev.target.value)} className="h-10" />
          </CampoModal>
        )}
        {tipo === "entrega" && (
          <div className="grid grid-cols-2 gap-4">
            <CampoModal id="enc-entregador" rotulo="Entregador" erro={erros.entregadorId}>
              <SelectNativo id="enc-entregador" value={entregadorId} onChange={(ev) => setEntregadorId(ev.target.value)}>
                <option value="">{opcoesEntregadores.length ? "Definir depois" : "Nenhum cadastrado"}</option>
                {opcoesEntregadores.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.nome}
                  </option>
                ))}
              </SelectNativo>
            </CampoModal>
            <CampoModal id="enc-bairro" rotulo="Bairro" erro={erros.bairroId}>
              <SelectNativo
                id="enc-bairro"
                value={bairroId}
                onChange={(ev) => {
                  setBairroId(ev.target.value);
                  if (config.modo === "bairro") {
                    const b = entrega.bairros.find((x) => x.id === ev.target.value);
                    if (b) setTaxa(moeda(b.taxa));
                  }
                }}
              >
                <option value="">{entrega.bairros.length ? "Não definido" : "Nenhum cadastrado"}</option>
                {entrega.bairros.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nome}
                    {config.modo === "bairro" ? ` · ${formatarMoeda(b.taxa)}` : ""}
                  </option>
                ))}
              </SelectNativo>
            </CampoModal>
          </div>
        )}

        <CampoModal id="enc-producao" rotulo="Produção">
          <div id="enc-producao" role="radiogroup" className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
            {(Object.keys(PRODUCAO) as Producao[]).map((p) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={producao === p}
                onClick={() => setProducao(p)}
                className={cn(
                  "rounded-md px-2 py-2 text-sm font-medium transition-colors",
                  producao === p ? "bg-card shadow-xs" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {PRODUCAO[p].rotulo}
              </button>
            ))}
          </div>
        </CampoModal>

        {/* Itens */}
        <fieldset className="flex flex-col gap-3">
          <legend className="sr-only">Itens do pedido</legend>
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Itens do pedido</p>
            {itens.length < LIMITES.itens && (
              <button type="button" onClick={() => setItens((l) => [...l, { fichaId: null, nome: "", quantidade: "1", preco: "" }])} className="flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-medium text-primary hover:bg-primary-soft">
                <Plus className="size-4" />
                Adicionar
              </button>
            )}
          </div>
          {itens.map((it, i) => {
            const sub = num(it.quantidade) * num(it.preco);
            return (
              <div key={i} className="flex flex-col gap-2 rounded-xl bg-muted/50 p-3 ring-1 ring-foreground/10">
                <SelectNativo aria-label={`Produto do item ${i + 1}`} value={it.fichaId ?? LIVRE} onChange={(ev) => escolherProduto(i, ev.target.value)}>
                  <option value={LIVRE}>Item livre (digite abaixo)</option>
                  {catalogo.length > 0 && (
                    <optgroup label="Produtos do Precificar">
                      {catalogo.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome}
                          {p.preco ? ` · ${formatarMoeda(p.preco)}` : ""}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </SelectNativo>
                <Input aria-label={`O que é o item ${i + 1}`} value={it.nome} maxLength={LIMITES.texto} placeholder="O que é? Ex.: Bolo de chocolate 1 kg" onChange={(ev) => mudarItem(i, { nome: ev.target.value })} className="h-10 bg-card" />
                <div className="grid grid-cols-[1fr_1.4fr_auto] items-end gap-2">
                  <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                    Qtd
                    <Input inputMode="decimal" value={it.quantidade} onChange={(ev) => mudarItem(i, { quantidade: mascaraMilhar(ev.target.value, 3) })} className="h-10 bg-card text-center text-foreground" />
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                    Preço un. (R$)
                    <Input inputMode="numeric" value={it.preco} placeholder="0,00" onChange={(ev) => mudarItem(i, { preco: mascaraMoeda(ev.target.value) })} className="h-10 bg-card text-foreground" />
                  </label>
                  <button
                    type="button"
                    aria-label={`Remover item ${i + 1}`}
                    disabled={itens.length === 1}
                    onClick={() => setItens((l) => l.filter((_, j) => j !== i))}
                    className="flex size-10 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10 disabled:opacity-30"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <p className="text-right text-xs text-muted-foreground">
                  Subtotal: <strong className="text-foreground tabular-nums">{formatarMoeda(sub)}</strong>
                </p>
              </div>
            );
          })}
          {erros.itens && <p className="text-xs text-destructive">{erros.itens}</p>}
        </fieldset>

        <div className="grid grid-cols-2 gap-4">
          <CampoModal id="enc-taxa" rotulo="Taxa de entrega (R$)">
            <Input id="enc-taxa" inputMode="numeric" value={taxa} placeholder="0,00" onChange={(ev) => setTaxa(mascaraMoeda(ev.target.value))} className="h-10" />
            {sug && num(taxa) !== sug.valor && (
              <button type="button" onClick={() => setTaxa(moeda(sug.valor))} className="flex items-center gap-1 self-start text-xs font-medium text-primary hover:underline">
                <Sparkles className="size-3.5" />
                Usar {formatarMoeda(sug.valor)} ({sug.texto})
              </button>
            )}
            {sug && num(taxa) === sug.valor && <p className="text-xs text-muted-foreground">Calculada: {sug.texto}.</p>}
            {foraDasFaixas && <p className="text-xs text-highlight-strong">≈ {paraTexto(km!, 1)} km: fora das faixas de distância.</p>}
            {tipo === "entrega" && config.modo === "distancia" && km == null && (
              <TaxaPorDistancia
                semOrigem={!origem}
                semCliente={!partesDo(clienteId)}
                buscando={buscando}
                semLocal={semLocal}
                onCalcular={calcularDistancia}
              />
            )}
          </CampoModal>
          <CampoModal id="enc-desc" rotulo="Desconto" erro={erros.desconto}>
            <div className="flex">
              <Input
                id="enc-desc"
                inputMode="numeric"
                value={desconto}
                placeholder={descontoTipo === "valor" ? "0,00" : "0"}
                aria-invalid={!!erros.desconto}
                onChange={(ev) => setDesconto(descontoTipo === "valor" ? mascaraMoeda(ev.target.value) : mascaraMilhar(ev.target.value, 1))}
                className="h-10 min-w-0 rounded-r-none"
              />
              <div role="radiogroup" aria-label="Tipo de desconto" className="flex shrink-0 overflow-hidden rounded-r-lg border border-l-0 border-input">
                {(["valor", "percentual"] as DescontoTipo[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={descontoTipo === t}
                    onClick={() => {
                      setDescontoTipo(t);
                      setDesconto("");
                    }}
                    className={cn("w-9 text-xs font-semibold", descontoTipo === t ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
                  >
                    {t === "valor" ? "R$" : "%"}
                  </button>
                ))}
              </div>
            </div>
          </CampoModal>
        </div>

        <CampoModal id="enc-recebido" rotulo="Valor já recebido (R$)" descricao="Sinal ou pagamento total. A situação (a receber, sinal, pago) sai daqui." erro={erros.valorRecebido}>
          <div className="flex gap-2">
            <Input id="enc-recebido" inputMode="numeric" value={recebido} placeholder="0,00" aria-invalid={!!erros.valorRecebido} onChange={(ev) => (setRecebido(mascaraMoeda(ev.target.value)), setErros((x) => ({ ...x, valorRecebido: "" })))} className="h-10 min-w-0 flex-1" />
            <button type="button" disabled={!conta.total} onClick={() => setRecebido(moeda(conta.total))} className="shrink-0 rounded-lg px-3 text-sm font-medium text-primary ring-1 ring-foreground/15 hover:bg-primary-soft disabled:opacity-40">
              Recebido tudo
            </button>
          </div>
        </CampoModal>
        {recebidoNum > 0 && (
          <CampoModal
            id="enc-forma"
            rotulo="Forma de pagamento"
            descricao="O valor recebido entra no Financeiro como recebimento pago (conta padrão, Vendas › Encomendas)."
          >
            <SelectNativo id="enc-forma" value={forma} onChange={(ev) => setForma(ev.target.value as FormaPagamento | "")}>
              <option value="">Não informada</option>
              {(Object.keys(FORMAS) as FormaPagamento[]).map((f) => (
                <option key={f} value={f}>
                  {FORMAS[f]}
                </option>
              ))}
            </SelectNativo>
          </CampoModal>
        )}

        <CampoModal id="enc-obs-cli" rotulo="Observações do cliente">
          <textarea id="enc-obs-cli" rows={2} value={obsCliente} maxLength={LIMITES.observacao} placeholder="Ex.: sem lactose, recado no cartão, retirar às 16h..." onChange={(ev) => setObsCliente(ev.target.value)} className={classeTextarea} />
        </CampoModal>
        <CampoModal id="enc-obs-int" rotulo="Observações internas (equipe)">
          <textarea id="enc-obs-int" rows={2} value={obsInterna} maxLength={LIMITES.observacao} placeholder="Ex.: usar forma nova, separar caixa térmica..." onChange={(ev) => setObsInterna(ev.target.value)} className={classeTextarea} />
        </CampoModal>

        <div className="flex flex-col gap-1.5 rounded-xl bg-primary-soft/70 p-4 text-sm">
          <Linha rotulo="Itens" valor={formatarMoeda(conta.subtotal)} />
          {conta.desconto > 0 && <Linha rotulo="Desconto" valor={`− ${formatarMoeda(conta.desconto)}`} />}
          {num(taxa) > 0 && <Linha rotulo="Taxa de entrega" valor={formatarMoeda(num(taxa))} />}
          <div className="mt-1 flex items-end justify-between border-t border-primary/15 pt-2">
            <span className="font-medium">Total da encomenda</span>
            <span className="text-2xl font-bold tabular-nums">{formatarMoeda(conta.total)}</span>
          </div>
          {recebidoNum > 0 && recebidoNum < conta.total && (
            <Linha rotulo="Falta receber" valor={formatarMoeda(conta.total - recebidoNum)} />
          )}
        </div>
      </ModalFormulario>

      {novoCliente && (
        <ModalCliente
          onFechar={() => setNovoCliente(false)}
          onSalvo={(id, nome, partes) => {
            setCriados((l) => [...l, { id, nome, partes }]);
            escolherCliente(id, partes);
            setNovoCliente(false);
          }}
        />
      )}
    </>
  );
}

/** Aviso da taxa por distância quando ainda não dá para calcular. */
function TaxaPorDistancia({
  semOrigem,
  semCliente,
  buscando,
  semLocal,
  onCalcular,
}: {
  semOrigem: boolean;
  semCliente: boolean;
  buscando: boolean;
  semLocal: boolean;
  onCalcular: () => void;
}) {
  if (semOrigem) return <p className="text-xs text-muted-foreground">Cadastre o endereço de saída em Entregas › Taxas para calcular pela distância.</p>;
  if (semCliente) return <p className="text-xs text-muted-foreground">Escolha um cliente com endereço cadastrado para calcular pela distância.</p>;
  if (semLocal) return <p className="text-xs text-highlight-strong">Não achamos o endereço do cliente no mapa. Digite a taxa.</p>;
  return (
    <button type="button" disabled={buscando} onClick={onCalcular} className="flex items-center gap-1 self-start text-xs font-medium text-primary hover:underline disabled:opacity-60">
      {buscando ? <LoaderCircle className="size-3.5 animate-spin" /> : <MapPin className="size-3.5" />}
      Calcular pela distância
    </button>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex items-center justify-between text-muted-foreground">
      <span>{rotulo}</span>
      <span className="tabular-nums text-foreground">{valor}</span>
    </div>
  );
}
