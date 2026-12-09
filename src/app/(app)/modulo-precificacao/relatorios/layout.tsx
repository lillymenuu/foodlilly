import { LarguraTotal } from "@/components/largura-total";

/** Tela com a largura inteira (ver `LarguraTotal`). */
export default function Layout({ children }: LayoutProps<"/modulo-precificacao/relatorios">) {
  return <LarguraTotal>{children}</LarguraTotal>;
}
