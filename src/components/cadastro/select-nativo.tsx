"use client";

import { Children, Fragment, isValidElement, useMemo } from "react";
import { Select as SelectPrimitive } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "cn";

/**
 * Seletor do sistema: lista própria (Base UI), com o mesmo visual dos menus (ex.: "Ordenar"),
 * abrindo logo abaixo do campo, cantos arredondados e animação suave.
 *
 * Mantém a forma do <select> nativo para não mudar as telas: recebe <option> e <optgroup>
 * como filhos, `value` e `onChange(e)` com `e.target.value`. O `id` vai para o botão, então o
 * <label htmlFor> continua funcionando.
 */

type Opcao = { valor: string; rotulo: React.ReactNode; desabilitada: boolean; dica: boolean };

// "Selecione..." / "Escolha..." com valor vazio é só dica: aparece apagada no campo e não entra na lista.
// Valores vazios reais ("Todas as categorias") continuam como opção.
const ehDica = (valor: string, texto: string) => valor === "" && /^(selecione|escolha)/i.test(texto.trim());
type Grupo = { rotulo: string | null; opcoes: Opcao[] };

// O Base UI trata "" como valor comum; usamos um marcador para não confundir com "sem valor".
const VAZIO = "__vazio__";
const paraInterno = (v: string) => (v === "" ? VAZIO : v);
const paraExterno = (v: string) => (v === VAZIO ? "" : v);

const textoDe = (n: React.ReactNode): string =>
  typeof n === "string" || typeof n === "number"
    ? String(n)
    : Array.isArray(n)
      ? n.map(textoDe).join("")
      : isValidElement<{ children?: React.ReactNode }>(n)
        ? textoDe(n.props.children)
        : "";

/** Lê os <option>/<optgroup> (inclusive dentro de fragmentos e condicionais). */
function lerOpcoes(children: React.ReactNode): Grupo[] {
  const grupos: Grupo[] = [{ rotulo: null, opcoes: [] }];
  const percorrer = (nos: React.ReactNode, grupo: Grupo) => {
    Children.forEach(nos, (no) => {
      if (!isValidElement<Record<string, unknown>>(no)) return;
      if (no.type === Fragment) return percorrer(no.props.children as React.ReactNode, grupo);
      if (no.type === "optgroup") {
        const novo: Grupo = { rotulo: String(no.props.label ?? ""), opcoes: [] };
        grupos.push(novo);
        percorrer(no.props.children as React.ReactNode, novo);
        // Opções depois do grupo voltam para um bloco sem título.
        const resto: Grupo = { rotulo: null, opcoes: [] };
        grupos.push(resto);
        grupo = resto;
        return;
      }
      if (no.type === "option") {
        const rotulo = no.props.children as React.ReactNode;
        const valor = no.props.value != null ? String(no.props.value) : textoDe(rotulo);
        grupo.opcoes.push({ valor, rotulo, desabilitada: Boolean(no.props.disabled), dica: ehDica(valor, textoDe(rotulo)) });
      }
    });
  };
  percorrer(children, grupos[0]);
  return grupos.filter((g) => g.opcoes.length);
}

export function SelectNativo({
  id,
  value,
  onChange,
  disabled,
  className,
  children,
  prefixo,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedby,
}: {
  id?: string;
  value: string;
  onChange?: (e: { target: { value: string } }) => void;
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
  /** Algo à esquerda do texto (ex.: bandeira do país). */
  prefixo?: React.ReactNode;
  "aria-label"?: string;
  "aria-invalid"?: boolean | "true" | "false";
  "aria-describedby"?: string;
}) {
  const grupos = useMemo(() => lerOpcoes(children), [children]);
  const dica = grupos.flatMap((g) => g.opcoes).find((o) => o.dica && o.valor === value);
  const visiveis = useMemo(
    () => grupos.map((g) => ({ ...g, opcoes: g.opcoes.filter((o) => !o.dica) })).filter((g) => g.opcoes.length),
    [grupos],
  );
  const itens = useMemo(
    () => grupos.flatMap((g) => g.opcoes.map((o) => ({ value: paraInterno(o.valor), label: o.rotulo }))),
    [grupos],
  );

  return (
    <SelectPrimitive.Root
      items={itens}
      value={paraInterno(value)}
      disabled={disabled}
      onValueChange={(v) => {
        if (v == null) return;
        onChange?.({ target: { value: paraExterno(String(v)) } });
      }}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedby}
        className={cn(
          "flex h-10 w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-input bg-muted/60 pr-3 pl-3 text-left text-base outline-none transition-colors select-none hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-popup-open:border-ring data-popup-open:ring-3 data-popup-open:ring-ring/30 md:text-sm",
          className,
        )}
      >
        {prefixo && <span className="flex shrink-0">{prefixo}</span>}
        {dica ? (
          <span className="min-w-0 flex-1 truncate text-muted-foreground">{dica.rotulo}</span>
        ) : (
          <SelectPrimitive.Value className="min-w-0 flex-1 truncate" />
        )}
        <SelectPrimitive.Icon className="flex shrink-0 opacity-60 transition-transform duration-200 data-popup-open:rotate-180">
          <ChevronDown className="size-4" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner
          side="bottom"
          align="start"
          sideOffset={6}
          alignItemWithTrigger={false}
          collisionPadding={8}
          className="isolate z-50 outline-none"
        >
          <SelectPrimitive.Popup
            className={cn(
              "max-h-[min(var(--available-height),20rem)] w-(--anchor-width) min-w-44 origin-(--transform-origin) overflow-y-auto overscroll-contain rounded-xl bg-popover p-1.5 text-popover-foreground shadow-lg ring-1 ring-foreground/10 outline-none",
              "transition-[opacity,transform] duration-150 ease-out data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none",
            )}
          >
            <SelectPrimitive.List>
              {visiveis.map((g, i) => (
                <SelectPrimitive.Group key={i} className={cn(i > 0 && "mt-1 border-t pt-1")}>
                  {g.rotulo && (
                    <SelectPrimitive.GroupLabel className="px-2.5 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">
                      {g.rotulo}
                    </SelectPrimitive.GroupLabel>
                  )}
                  {g.opcoes.map((o) => (
                    <SelectPrimitive.Item
                      key={o.valor}
                      value={paraInterno(o.valor)}
                      disabled={o.desabilitada}
                      className="relative flex cursor-pointer items-center gap-2 rounded-lg py-2 pr-9 pl-2.5 text-sm outline-none select-none data-disabled:cursor-default data-disabled:opacity-50 data-highlighted:bg-muted data-selected:font-medium"
                    >
                      <SelectPrimitive.ItemText className="min-w-0 flex-1 truncate">{o.rotulo}</SelectPrimitive.ItemText>
                      <SelectPrimitive.ItemIndicator className="absolute right-2.5 flex">
                        <Check className="size-4" />
                      </SelectPrimitive.ItemIndicator>
                    </SelectPrimitive.Item>
                  ))}
                </SelectPrimitive.Group>
              ))}
            </SelectPrimitive.List>
          </SelectPrimitive.Popup>
        </SelectPrimitive.Positioner>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
