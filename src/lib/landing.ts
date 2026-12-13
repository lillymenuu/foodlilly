import "server-only";

import { eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

import { mesclarLanding, type ConteudoLanding } from "@/config/landing";
import { db } from "@/db";
import { configuracoes } from "@/db/schema";

export const TAG_LANDING = "landing";

/**
 * Textos da página inicial. Guardados em cache (a página continua estática);
 * salvar no painel chama `updateTag(TAG_LANDING)` e a página já sai com os novos.
 */
export async function obterLanding(): Promise<ConteudoLanding> {
  "use cache";
  cacheTag(TAG_LANDING);
  cacheLife("max");
  const [c] = await db
    .select({ landing: configuracoes.landing })
    .from(configuracoes)
    .where(eq(configuracoes.id, "sistema"))
    .limit(1);
  return mesclarLanding(c?.landing);
}
