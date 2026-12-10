import { LarguraTotal } from "@/components/largura-total";

/**
 * Tela com a largura inteira (ver `LarguraTotal`). `modal` mostra a ficha técnica da receita
 * por cima do estoque ("Ver receita"), pela rota interceptada em `@modal`.
 */
export default function Layout({ children, modal }: LayoutProps<"/modulo-estoque/preparacoes">) {
  return (
    <LarguraTotal>
      {children}
      {modal}
    </LarguraTotal>
  );
}
