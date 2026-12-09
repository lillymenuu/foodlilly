import { LarguraTotal } from "@/components/largura-total";

/** Tela com a largura inteira (ver `LarguraTotal`). */
export default function Layout({ children }: LayoutProps<"/modulo-precificacao/equipamentos">) {
  return <LarguraTotal>{children}</LarguraTotal>;
}
