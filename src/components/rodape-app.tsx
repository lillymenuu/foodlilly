import { cacheLife } from "next/cache";

/** Rodapé das telas logadas (cliente e painel). O ano acompanha a data, revisto a cada hora. */
export async function RodapeApp() {
  "use cache";
  cacheLife("hours");
  const ano = new Intl.DateTimeFormat("en", { timeZone: "America/Sao_Paulo", year: "numeric" }).format(new Date());
  return (
    <footer className="mt-auto border-t bg-card px-4 py-5 text-center text-sm text-muted-foreground md:px-6">
      Todos os direitos reservados ao foodlilly ©{ano}
    </footer>
  );
}
