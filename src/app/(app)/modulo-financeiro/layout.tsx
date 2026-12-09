import { LarguraTotal } from "@/components/largura-total";

/** Todo o Financeiro usa a largura inteira da tela. */
export default function Layout({ children }: LayoutProps<"/modulo-financeiro">) {
  return <LarguraTotal>{children}</LarguraTotal>;
}
