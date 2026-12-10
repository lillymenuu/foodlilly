import { LarguraTotal } from "@/components/largura-total";

/** Tela com a largura inteira (ver `LarguraTotal`). */
export default function Layout({ children }: LayoutProps<"/modulo-estoque/preparacoes">) {
  return <LarguraTotal>{children}</LarguraTotal>;
}
