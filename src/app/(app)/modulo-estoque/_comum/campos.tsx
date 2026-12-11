"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowUpRight, Clock, LoaderCircle, MapPin, Package, Plus, Users } from "lucide-react";
import { cn } from "cn";

import { CampoData as EntradaData } from "@/components/campo-data";
import { SelectNativo } from "@/components/cadastro/select-nativo";
import { notificar } from "@/components/notificacoes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

import { criarPosicao } from "./actions";
import {
  formatarQtd,
  hojeBr,
  nomeUnidade,
  type Posicao,
  type Responsavel,
  type Unidade,
} from "./tipos";

/** Caixa com o saldo atual ("Estoque atual: 3 Gramas"). */
export function CaixaSaldo({
  rotulo,
  quantidade,
  unidade,
  tom = "neutro",
}: {
  rotulo: string;
  quantidade: number;
  unidade: Unidade;
  tom?: "neutro" | "entrada";
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border bg-muted/40 p-4">
      <div>
        <p className="text-xs text-muted-foreground">{rotulo}</p>
        <p className="mt-0.5 text-2xl font-bold tabular-nums">
          {formatarQtd(quantidade)}{" "}
          <span className="text-sm font-medium text-muted-foreground">
            {nomeUnidade(unidade, quantidade)}
          </span>
        </p>
      </div>
      <Package
        className={cn(
          "size-7",
          tom === "entrada" ? "text-success" : "text-muted-foreground",
        )}
      />
    </div>
  );
}

/** Data da movimentação: hoje ou retroativa (até hoje). */
export function CampoData({
  rotulo,
  valor,
  onValor,
  erro,
}: {
  rotulo: string;
  /** null = hoje. */
  valor: string | null;
  onValor: (v: string | null) => void;
  erro?: string;
}) {
  const id = useId();
  const retroativa = valor !== null;
  return (
    <div className="flex flex-col gap-2 rounded-xl border p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Clock className="size-4 text-muted-foreground" />
          {rotulo}
        </span>
        <span className="flex items-center gap-2 text-xs font-medium">
          <span className={retroativa ? "text-muted-foreground" : "text-success"}>
            Hoje
          </span>
          <Switch
            checked={retroativa}
            onCheckedChange={(v) => onValor(v ? hojeBr() : null)}
            aria-label="Data retroativa"
          />
          <span className={retroativa ? "text-foreground" : "text-muted-foreground"}>
            Retroativa
          </span>
        </span>
      </div>
      {retroativa && (
        <>
          <label htmlFor={id} className="sr-only">
            Data
          </label>
          <EntradaData
            id={id}
            value={valor}
            max={hojeBr()}
            onChange={(e) => onValor(e.target.value)}
            aria-invalid={Boolean(erro)}
          />
          {erro && <p className="text-xs text-destructive">{erro}</p>}
        </>
      )}
    </div>
  );
}

/** Posição: lista das existentes + criar uma nova ali mesmo. */
export function CampoPosicao({
  id,
  rotulo = "Posição",
  descricao,
  posicoes,
  valor,
  onValor,
  onCriada,
  erro,
  semPosicao = "Sem posição",
  excluir,
}: {
  id: string;
  rotulo?: string;
  descricao?: string;
  posicoes: Posicao[];
  valor: string | null;
  onValor: (v: string | null) => void;
  onCriada: (p: Posicao) => void;
  erro?: string;
  /** Texto da opção vazia; null esconde a opção. */
  semPosicao?: string | null;
  /** Posição que não pode ser escolhida (ex.: a origem da transferência). */
  excluir?: string | null;
}) {
  const [criando, setCriando] = useState(posicoes.length === 0);
  const [nome, setNome] = useState("");
  const [salvando, iniciar] = useTransition();
  const opcoes = posicoes.filter((p) => p.id !== excluir);

  function criar() {
    if (!nome.trim()) return;
    iniciar(async () => {
      const r = await criarPosicao(nome);
      if (!r.ok || !r.posicao) {
        notificar.erro("Não foi possível criar", r.ok ? undefined : r.mensagem);
        return;
      }
      onCriada(r.posicao);
      onValor(r.posicao.id);
      setNome("");
      setCriando(false);
      notificar.sucesso("Posição criada", r.posicao.nome);
    });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>{rotulo}</Label>
        {opcoes.length > 0 && (
          <button
            type="button"
            onClick={() => setCriando((c) => !c)}
            className="flex items-center gap-1 rounded text-xs font-semibold text-amber-700 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Plus className="size-3.5" />
            {criando ? "Escolher da lista" : "Nova posição"}
          </button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {opcoes.length === 0 && posicoes.length === 0
          ? "Você ainda não tem posições. Crie a primeira aqui mesmo: é onde o insumo fica guardado (prateleira, freezer, geladeira)."
          : (descricao ?? "Onde o insumo fica guardado.")}
      </p>
      {criando ? (
        <div className="flex gap-2">
          <Input
            id={id}
            value={nome}
            maxLength={50}
            onChange={(e) => setNome(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                criar();
              }
            }}
            placeholder="Ex.: Prateleira 1"
          />
          <Button
            type="button"
            variant="highlight"
            onClick={criar}
            disabled={salvando || !nome.trim()}
            className="h-10 shrink-0"
          >
            {salvando ? (
              <LoaderCircle className="animate-spin" data-icon="inline-start" />
            ) : (
              <MapPin data-icon="inline-start" />
            )}
            Criar
          </Button>
        </div>
      ) : (
        <SelectNativo
          id={id}
          value={valor ?? ""}
          onChange={(e) => onValor(e.target.value || null)}
          aria-invalid={Boolean(erro)}
        >
          {semPosicao !== null && <option value="">{semPosicao}</option>}
          {opcoes.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </SelectNativo>
      )}
      {erro && <p className="text-xs text-destructive">{erro}</p>}
    </div>
  );
}

/** Funcionários responsáveis (opcional), marcados como etiquetas. */
export function CampoResponsaveis({
  responsaveis,
  valor,
  onValor,
}: {
  responsaveis: Responsavel[];
  valor: string[];
  onValor: (v: string[]) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 flex items-center gap-1.5 text-sm font-medium">
        <Users className="size-4 text-muted-foreground" />
        Funcionários responsáveis (opcional)
      </legend>
      {responsaveis.length ? (
        <div className="flex flex-wrap gap-2">
          {responsaveis.map((r) => {
            const marcado = valor.includes(r.id);
            return (
              <button
                key={r.id}
                type="button"
                role="checkbox"
                aria-checked={marcado}
                onClick={() =>
                  onValor(marcado ? valor.filter((v) => v !== r.id) : [...valor, r.id])
                }
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  marcado
                    ? "border-primary bg-primary-soft text-primary"
                    : "bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {r.nome}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed p-3 text-xs text-muted-foreground">
          Nenhum funcionário cadastrado.{" "}
          <Link
            href="/modulo-precificacao/funcionarios"
            className="inline-flex items-center gap-0.5 font-semibold text-amber-700 hover:underline"
          >
            Cadastrar funcionários
            <ArrowUpRight className="size-3" />
          </Link>
        </div>
      )}
    </fieldset>
  );
}

/** Seletor de duas opções em pílula (Manual | Automático). */
export function Alternador<T extends string>({
  rotulo,
  opcoes,
  valor,
  onValor,
}: {
  rotulo: string;
  opcoes: { valor: T; rotulo: string }[];
  valor: T;
  onValor: (v: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={rotulo}
      className="inline-flex shrink-0 rounded-lg bg-muted p-1"
    >
      {opcoes.map((o) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={valor === o.valor}
          onClick={() => onValor(o.valor)}
          className={cn(
            "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
            valor === o.valor
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.rotulo}
        </button>
      ))}
    </div>
  );
}
