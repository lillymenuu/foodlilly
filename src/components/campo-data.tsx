"use client";

import { useRef, useState } from "react";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";

import { SelectNativo } from "@/components/cadastro/select-nativo";

/**
 * Campo de data do sistema: digitação com máscara (dd/mm/aaaa) + calendário próprio, no
 * visual dos seletores (abre abaixo do campo, cantos arredondados, animação suave).
 *
 * Mantém a forma do <input type="date"> para não mudar as telas: `value` em "AAAA-MM-DD"
 * (vazio = sem data), `onChange(e)` com `e.target.value`, `min` e `max`. O `id` vai para o
 * campo de texto, então o <label htmlFor> continua funcionando.
 */

const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** Hoje no horário de Brasília, "AAAA-MM-DD". */
const hojeIso = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

const iso = (a: number, m: number, d: number) =>
  `${String(a).padStart(4, "0")}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** "2026-12-11" -> "11/12/2026". */
const paraTexto = (v: string) => (v ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : "");

/** "11/12/2026" -> "2026-12-11" (ou null se não for uma data válida). */
function paraIso(texto: string): string | null {
  const m = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const [d, mes, a] = [+m[1], +m[2] - 1, +m[3]];
  const data = new Date(Date.UTC(a, mes, d));
  if (a < 1900 || data.getUTCMonth() !== mes || data.getUTCDate() !== d) return null;
  return iso(a, mes, d);
}

/** Digitação: só números, com as barras no lugar. */
function mascara(texto: string) {
  const n = texto.replace(/\D/g, "").slice(0, 8);
  return [n.slice(0, 2), n.slice(2, 4), n.slice(4)].filter(Boolean).join("/");
}

/** Soma dias a uma data "AAAA-MM-DD". */
function somarDias(v: string, dias: number) {
  const d = new Date(Date.UTC(+v.slice(0, 4), +v.slice(5, 7) - 1, +v.slice(8, 10) + dias));
  return d.toISOString().slice(0, 10);
}

/** As 6 semanas do mês (de domingo a sábado), com os dias dos meses vizinhos. */
function semanasDoMes(ano: number, mes: number) {
  const inicio = new Date(Date.UTC(ano, mes, 1));
  inicio.setUTCDate(1 - inicio.getUTCDay());
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(inicio);
    d.setUTCDate(inicio.getUTCDate() + i);
    return {
      valor: d.toISOString().slice(0, 10),
      dia: d.getUTCDate(),
      foraDoMes: d.getUTCMonth() !== mes,
    };
  });
}

const POPUP =
  "origin-(--transform-origin) rounded-2xl bg-popover p-4 text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none transition-[opacity,transform] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none";

const CAIXA =
  "flex h-10 w-full min-w-0 items-center rounded-lg border border-input bg-muted/60 transition-colors hover:border-foreground/25 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50 has-[[aria-invalid=true]]:border-destructive has-[[aria-invalid=true]]:ring-3 has-[[aria-invalid=true]]:ring-destructive/20";

type Props = {
  id?: string;
  value: string;
  onChange?: (e: { target: { value: string } }) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
  /** Para valores que dependem da hora atual (ex.: "agora"), calculados também no servidor. */
  suppressHydrationWarning?: boolean;
};

export function CampoData({
  id,
  value,
  onChange,
  min,
  max,
  disabled,
  className,
  placeholder = "dd/mm/aaaa",
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedby,
  suppressHydrationWarning,
}: Props) {
  const caixa = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const [aberto, setAberto] = useState(false);
  // Aberto pelo campo de texto: o foco fica nele (dá para seguir digitando).
  const peloCampo = useRef(false);
  const popup = useRef<HTMLDivElement>(null);
  const abrirPeloCampo = () => {
    peloCampo.current = true;
    setAberto(true);
  };

  // Texto digitado; acompanha o valor quando ele muda por fora (ou pelo calendário).
  const [texto, setTexto] = useState(paraTexto(value));
  const [ultimoValor, setUltimoValor] = useState(value);
  if (value !== ultimoValor) {
    setUltimoValor(value);
    setTexto(paraTexto(value));
  }

  const permitido = (v: string) => (!min || v >= min) && (!max || v <= max);

  function escolher(v: string) {
    setTexto(paraTexto(v));
    if (v !== value) onChange?.({ target: { value: v } });
  }

  function digitar(bruto: string) {
    // Data completa + mais um número (digitado no meio do campo): ignora, senão viraria outra data.
    if (bruto.replace(/\D/g, "").length > 8) return;
    const novo = mascara(bruto);
    setTexto(novo);
    if (novo === "") return escolher("");
    const v = paraIso(novo);
    if (v && permitido(v)) escolher(v);
  }

  return (
    <PopoverPrimitive.Root
      open={aberto}
      onOpenChange={(abrir, detalhes) => {
        // Clicar no campo com o calendário aberto não fecha (o clique abre de novo).
        const alvo = detalhes.event?.target;
        if (!abrir && alvo instanceof Node && caixa.current?.contains(alvo)) return;
        if (abrir) peloCampo.current = false;
        setAberto(abrir);
      }}
    >
      <div ref={caixa} className={cn(CAIXA, className)}>
        <input
          ref={campo}
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={placeholder}
          value={texto}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-invalid={ariaInvalid}
          aria-describedby={ariaDescribedby}
          suppressHydrationWarning={suppressHydrationWarning}
          onChange={(e) => digitar(e.target.value)}
          onClick={() => !disabled && abrirPeloCampo()}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || (e.key === "Enter" && !aberto)) {
              e.preventDefault();
              setAberto(true);
            }
            if (e.key === "Escape" && aberto) setAberto(false);
          }}
          // Ao sair com uma data incompleta, volta para a última válida.
          onBlur={() => setTexto(paraTexto(value))}
          className="h-full w-full min-w-0 bg-transparent pl-3 text-base tabular-nums outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed md:text-sm"
        />
        <PopoverPrimitive.Trigger
          disabled={disabled}
          aria-label="Abrir calendário"
          className="mr-1 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed"
        >
          <CalendarDays className="size-4.5" />
        </PopoverPrimitive.Trigger>
      </div>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner
          anchor={caixa}
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={8}
          className="isolate z-50 outline-none"
        >
          <PopoverPrimitive.Popup
            ref={popup}
            // Pelo campo, o foco continua nele; pelo botão, vai para o dia escolhido (ou hoje).
            initialFocus={() =>
              peloCampo.current
                ? false
                : (popup.current?.querySelector<HTMLElement>('[data-dia][tabindex="0"]') ?? true)
            }
            finalFocus={campo}
            className={POPUP}
          >
            <Calendario
              valor={value}
              permitido={permitido}
              onEscolher={(v) => {
                escolher(v);
                setAberto(false);
              }}
            />
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

/** Calendário (o do CampoData); também usado solto, dentro de modais. */
export function Calendario({
  valor,
  permitido = () => true,
  onEscolher,
  anos,
}: {
  valor: string;
  permitido?: (v: string) => boolean;
  onEscolher: (v: string) => void;
  /** Mês e ano escolhidos em listas no topo (ex.: aniversários), entre estes anos. */
  anos?: { de: number; ate: number };
}) {
  const hoje = hojeIso();
  const inicial = valor || hoje;
  const [mes, setMes] = useState({ ano: +inicial.slice(0, 4), mes: +inicial.slice(5, 7) - 1 });
  // Dia com o foco do teclado (setas andam por ele).
  const [foco, setFoco] = useState(inicial);
  const grade = useRef<HTMLDivElement>(null);

  const dias = semanasDoMes(mes.ano, mes.mes);
  const mudarMes = (delta: number) =>
    setMes(({ ano, mes: m }) => {
      const d = new Date(Date.UTC(ano, m + delta, 1));
      return { ano: d.getUTCFullYear(), mes: d.getUTCMonth() };
    });

  function moverFoco(novo: string) {
    setFoco(novo);
    setMes({ ano: +novo.slice(0, 4), mes: +novo.slice(5, 7) - 1 });
    requestAnimationFrame(() =>
      grade.current?.querySelector<HTMLButtonElement>(`[data-dia="${novo}"]`)?.focus(),
    );
  }

  const focoNoMes = dias.some((d) => d.valor === foco && !d.foraDoMes);
  const tabulavel = focoNoMes ? foco : iso(mes.ano, mes.mes, 1);

  return (
    <div className="w-[min(18.5rem,calc(100vw-3rem))]">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => mudarMes(-1)}
          aria-label="Mês anterior"
          className="flex size-9 cursor-pointer items-center justify-center rounded-full text-foreground/80 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronLeft className="size-5" />
        </button>
        {anos ? (
          <div className="flex min-w-0 flex-1 gap-1.5 px-1.5">
            <div className="min-w-0 flex-[1.4]">
              <SelectNativo aria-label="Mês" value={String(mes.mes)} onChange={(e) => setMes((x) => ({ ...x, mes: +e.target.value }))} className="h-9">
                {MESES.map((m, i) => (
                  <option key={m} value={String(i)}>
                    {m}
                  </option>
                ))}
              </SelectNativo>
            </div>
            <div className="min-w-0 flex-1">
              <SelectNativo aria-label="Ano" value={String(mes.ano)} onChange={(e) => setMes((x) => ({ ...x, ano: +e.target.value }))} className="h-9">
                {Array.from({ length: anos.ate - anos.de + 1 }, (_, i) => anos.ate - i).map((a) => (
                  <option key={a} value={String(a)}>
                    {a}
                  </option>
                ))}
              </SelectNativo>
            </div>
          </div>
        ) : (
          <p className="text-lg font-semibold" aria-live="polite">
            {MESES[mes.mes]} <span className="font-medium">{mes.ano}</span>
          </p>
        )}
        <button
          type="button"
          onClick={() => mudarMes(1)}
          aria-label="Próximo mês"
          className="flex size-9 cursor-pointer items-center justify-center rounded-full text-foreground/80 outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronRight className="size-5" />
        </button>
      </div>

      <div
        ref={grade}
        role="grid"
        aria-label={`${MESES[mes.mes]} de ${mes.ano}`}
        className="grid grid-cols-7 gap-y-1 text-center"
        onKeyDown={(e) => {
          const passos: Record<string, number> = {
            ArrowLeft: -1,
            ArrowRight: 1,
            ArrowUp: -7,
            ArrowDown: 7,
          };
          if (e.key in passos) {
            e.preventDefault();
            moverFoco(somarDias(tabulavel, passos[e.key]));
          } else if (e.key === "PageUp" || e.key === "PageDown") {
            e.preventDefault();
            moverFoco(somarDias(tabulavel, e.key === "PageUp" ? -30 : 30));
          }
        }}
      >
        {SEMANA.map((s) => (
          <span key={s} role="columnheader" className="pb-2 text-sm font-medium text-muted-foreground">
            {s}
          </span>
        ))}
        {dias.map((d) => {
          const escolhido = d.valor === valor;
          const ehHoje = d.valor === hoje;
          const livre = permitido(d.valor);
          return (
            <span key={d.valor} role="gridcell" className="flex justify-center">
              <button
                type="button"
                data-dia={d.valor}
                tabIndex={d.valor === tabulavel ? 0 : -1}
                disabled={!livre}
                aria-pressed={escolhido}
                aria-current={ehHoje ? "date" : undefined}
                aria-label={`${d.dia} de ${MESES[+d.valor.slice(5, 7) - 1]} de ${d.valor.slice(0, 4)}`}
                onClick={() => onEscolher(d.valor)}
                onFocus={() => setFoco(d.valor)}
                className={cn(
                  "flex size-9 cursor-pointer items-center justify-center rounded-full text-sm font-medium tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  d.foraDoMes ? "text-muted-foreground/70" : "text-foreground",
                  escolhido
                    ? "bg-primary text-primary-foreground hover:bg-primary-strong"
                    : "hover:bg-muted",
                  ehHoje && !escolhido && "ring-1 ring-foreground/30",
                  !livre && "cursor-not-allowed opacity-35 hover:bg-transparent",
                )}
              >
                {d.dia}
              </button>
            </span>
          );
        })}
      </div>

      {permitido(hoje) && valor !== hoje && (
        <div className="mt-3 flex justify-end border-t pt-3">
          <button
            type="button"
            onClick={() => onEscolher(hoje)}
            className="cursor-pointer rounded-md px-2 py-1 text-sm font-medium text-primary outline-none hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-ring"
          >
            Hoje
          </button>
        </div>
      )}
    </div>
  );
}

/** Hora com máscara (hh:mm). */
function mascaraHora(texto: string) {
  const n = texto.replace(/\D/g, "").slice(0, 4);
  return n.length > 2 ? `${n.slice(0, 2)}:${n.slice(2)}` : n;
}
const horaValida = (h: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h);

/**
 * Data e hora juntos, na forma do <input type="datetime-local">: `value` em
 * "AAAA-MM-DDTHH:MM" (vazio = sem data). A hora é digitada ao lado do calendário.
 */
export function CampoDataHora({
  id,
  value,
  onChange,
  disabled,
  className,
  "aria-label": ariaLabel,
  suppressHydrationWarning,
}: Omit<Props, "min" | "max" | "placeholder">) {
  const [data, horaAtual] = value ? value.split("T") : ["", ""];
  const [hora, setHora] = useState(horaAtual?.slice(0, 5) ?? "");
  const [ultimaHora, setUltimaHora] = useState(horaAtual);
  if (horaAtual !== ultimaHora) {
    setUltimaHora(horaAtual);
    setHora(horaAtual?.slice(0, 5) ?? "");
  }

  const emitir = (d: string, h: string) =>
    onChange?.({ target: { value: d ? `${d}T${horaValida(h) ? h : "00:00"}` : "" } });

  return (
    <div className={cn("flex h-10 min-w-0 gap-2", className)}>
      <CampoData
        id={id}
        value={data}
        disabled={disabled}
        aria-label={ariaLabel ? `${ariaLabel}: dia` : undefined}
        suppressHydrationWarning={suppressHydrationWarning}
        onChange={(e) => emitir(e.target.value, hora)}
        className="h-full flex-1"
      />
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="hh:mm"
        value={hora}
        disabled={disabled}
        aria-label={ariaLabel ? `${ariaLabel}: hora` : "Hora"}
        suppressHydrationWarning={suppressHydrationWarning}
        onChange={(e) => {
          const novo = mascaraHora(e.target.value);
          setHora(novo);
          if (horaValida(novo) && data) emitir(data, novo);
        }}
        onBlur={() => setHora(horaAtual?.slice(0, 5) ?? "")}
        className="h-full w-20 shrink-0 rounded-lg border border-input bg-muted/60 px-3 text-center text-base tabular-nums outline-none transition-colors placeholder:text-muted-foreground hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm"
      />
    </div>
  );
}
