import { LarguraTotal } from "@/components/largura-total";

/** Todo o módulo de Encomendas usa a largura inteira da tela. */
export default function Layout({ children }: LayoutProps<"/modulo-encomendas">) {
  return <LarguraTotal>{children}</LarguraTotal>;
}
