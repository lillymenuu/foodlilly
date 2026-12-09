/**
 * Ocupa toda a largura da área de conteúdo, ignorando o limite `max-w-6xl` do layout
 * (que continua valendo para as outras telas). Depende do `@container` no `SidebarInset`.
 * Usado direto na página ou num `layout.tsx` da rota.
 */
export function LarguraTotal({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex w-[calc(100cqw-2rem)] flex-col gap-6 self-center md:w-[calc(100cqw-3rem)] min-[1800px]:gap-8">
      {children}
    </div>
  );
}
