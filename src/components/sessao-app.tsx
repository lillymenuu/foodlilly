import { redirect } from "next/navigation";

import { AppSidebarAtual } from "@/components/app-sidebar";
import { BloqueioVencido } from "@/components/bloqueio-vencido";
import { MenuUsuarioApp } from "@/components/cabecalho-app";
import { Badge } from "@/components/ui/badge";
import { planoPorChave } from "@/config/planos";
import { obterConfiguracoes } from "@/lib/configuracoes";
import {
  acessoDo,
  obterNegocioAtual,
  obterSessao,
  semAcesso,
} from "@/lib/negocio-atual";
import { fotoDoUsuario } from "@/lib/r2";

/** Menu lateral da área logada (sem sessão, vai para o login). */
export async function SidebarSessao() {
  const sessao = await obterSessao();
  if (!sessao) redirect("/entrar");
  const negocio = await obterNegocioAtual();
  const vencido = semAcesso(acessoDo(negocio).situacao);
  return (
    <>
      <AppSidebarAtual />
      {vencido && <BloqueioVencido />}
    </>
  );
}

/** Usuário no canto do cabeçalho (o WhatsApp do suporte vem das configurações do sistema). */
export async function UsuarioCabecalho() {
  const sessao = await obterSessao();
  if (!sessao) return null;
  const config = await obterConfiguracoes();
  return (
    <MenuUsuarioApp
      usuario={{
        nome: sessao.user.name,
        email: sessao.user.email,
        foto: fotoDoUsuario(sessao.user.image),
      }}
      whatsapp={config.whatsapp}
    />
  );
}

/** Selo no topo: teste, plano ativo ou acesso vencido. */
export async function SeloAcesso() {
  const negocio = await obterNegocioAtual();
  const a = acessoDo(negocio);
  const texto =
    a.situacao === "isento"
      ? "Acesso liberado"
      : a.situacao === "pago"
        ? `${planoPorChave(negocio.plano).nome} · ativo`
        : a.situacao === "teste"
          ? `Teste grátis · ${a.dias === 1 ? "último dia" : `${a.dias} dias`}`
          : a.situacao === "bloqueado"
            ? "Acesso suspenso"
            : "Acesso vencido";
  return (
    <Badge
      variant="secondary"
      className={
        semAcesso(a.situacao)
          ? "bg-destructive/10 text-destructive"
          : a.situacao === "teste"
            ? "bg-highlight-soft text-highlight-foreground"
            : undefined
      }
    >
      {texto}
    </Badge>
  );
}
