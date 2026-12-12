import { imprimirElemento } from "@/lib/imprimir";

/** Imprime só o rótulo (lupa + tabela). */
export function imprimirRotulo(elemento: HTMLElement, titulo: string) {
  return imprimirElemento(elemento, `Tabela nutricional - ${titulo}`);
}
