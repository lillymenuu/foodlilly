import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto das telas de estoque (banner + grade). */
export function CarregandoEstoqueFichas() {
  return (
    <>
      <Skeleton className="h-60 rounded-2xl" />
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <Skeleton key={i} className="h-72 rounded-2xl" />
        ))}
      </div>
    </>
  );
}
