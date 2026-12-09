import { cn } from "cn";

import { SITUACOES, type Cliente } from "../tipos";

/** Selo colorido da situação do cliente (cor + texto, nunca só cor). */
export function SeloSituacao({ cliente }: { cliente: Pick<Cliente, "situacao" | "dias"> }) {
  const s = SITUACOES[cliente.situacao];
  const extra =
    cliente.situacao === "teste" && cliente.dias !== null
      ? ` · ${cliente.dias === 1 ? "último dia" : `${cliente.dias} dias`}`
      : "";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        s.classe,
      )}
    >
      <span className={cn("size-1.5 rounded-full", s.ponto)} aria-hidden />
      {s.rotulo}
      {extra}
    </span>
  );
}
