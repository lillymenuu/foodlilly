import "server-only";

import { eq } from "drizzle-orm";

import { db } from "@/db";
import { configuracoes } from "@/db/schema";

export type Configuracoes = typeof configuracoes.$inferSelect;

/** Configurações do sistema (Pix e WhatsApp da Assinatura). Sem linha salva, tudo vazio. */
export async function obterConfiguracoes(): Promise<Configuracoes> {
  const [c] = await db
    .select()
    .from(configuracoes)
    .where(eq(configuracoes.id, "sistema"))
    .limit(1);
  return (
    c ?? {
      id: "sistema",
      pixChave: null,
      pixTipo: null,
      pixRecebedor: null,
      whatsapp: null,
      landing: null,
      atualizadoEm: new Date(0),
    }
  );
}
