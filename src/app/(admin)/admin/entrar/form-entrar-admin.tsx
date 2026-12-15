"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Lock, Mail } from "lucide-react";

import {
  BotaoAcesso,
  BotaoGoogle,
  CampoAcesso,
  CampoSenha,
  Divisor,
  mensagemErroAcesso,
} from "@/components/acesso";
import { authClient } from "@/lib/auth-client";

import { confirmarAcessoPainel } from "./actions";

export function FormEntrarAdmin({
  voltar,
  google,
  erroGoogle,
}: {
  voltar: string;
  google: boolean;
  erroGoogle: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | undefined>(
    erroGoogle
      ? "Esta conta Google não tem acesso ao painel administrativo."
      : undefined,
  );
  const [entrando, setEntrando] = useState<"email" | "google" | null>(null);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !senha) return setErro("Informe o e-mail e a senha.");
    setErro(undefined);
    setEntrando("email");
    const { error } = await authClient.signIn.email({
      email: email.trim().toLowerCase(),
      password: senha,
      rememberMe: true,
    });
    if (error) {
      setEntrando(null);
      return setErro(mensagemErroAcesso(error));
    }
    // Conta de cliente não entra no painel: encerra a sessão aberta agora.
    if (!(await confirmarAcessoPainel())) {
      await authClient.signOut();
      setEntrando(null);
      return setErro("Esta conta não tem acesso ao painel administrativo.");
    }
    router.replace(voltar);
    router.refresh();
  }

  // Só a conta do SuperAdmin já cadastrada entra (o servidor recusa as outras e não cria conta).
  async function entrarGoogle() {
    setErro(undefined);
    setEntrando("google");
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: voltar,
      errorCallbackURL: "/admin/entrar?erro=google",
    });
    if (error) {
      setEntrando(null);
      setErro(mensagemErroAcesso(error));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-primary">
          Painel administrativo
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Acesso restrito ao administrador do sistema.
        </p>
      </div>

      <form onSubmit={entrar} noValidate className="flex flex-col gap-4">
        <CampoAcesso
          id="email-admin"
          rotulo="E-mail"
          icone={Mail}
          type="email"
          autoComplete="username"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoFocus
        />
        <CampoSenha
          id="senha-admin"
          rotulo="Senha"
          icone={Lock}
          autoComplete="current-password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
        />

        {erro && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-xl bg-destructive/10 px-3 py-2.5 text-sm text-destructive animate-in fade-in slide-in-from-top-1"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" />
            {erro}
          </p>
        )}

        <BotaoAcesso
          type="submit"
          carregando={entrando === "email"}
          disabled={entrando !== null}
        >
          Entrar no painel
        </BotaoAcesso>
      </form>

      {google && (
        <>
          <Divisor>ou</Divisor>
          <BotaoGoogle
            onClick={entrarGoogle}
            carregando={entrando === "google"}
          >
            Entrar com Google
          </BotaoGoogle>
        </>
      )}
    </div>
  );
}
