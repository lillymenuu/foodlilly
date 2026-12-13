"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  IdCard,
  KeyRound,
  LoaderCircle,
  LogOut,
  Pencil,
  User,
} from "lucide-react";

import { CampoAcesso, CampoSenha } from "@/components/acesso";
import { CampoFoto } from "@/components/campo-foto";
import { Bandeira } from "@/components/bandeira";
import { Aviso } from "@/components/formulario";
import { ModalCabecalho } from "@/components/modal-cabecalho";
import { notificar } from "@/components/notificacoes";
import { SelectNativo } from "@/components/cadastro/select-nativo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { authClient } from "@/lib/auth-client";
import {
  mascaraCpf,
  mascaraTelefone,
  PAISES,
  paisPorCodigo,
  SENHA_MINIMA,
} from "@/lib/cadastro";
import { iniciais } from "@/lib/texto";

import { telefoneTexto } from "@/app/(admin)/admin/tipos";

import { removerFotoAdmin, salvarFotoAdmin, salvarPerfilAdmin } from "./actions";

type Usuario = {
  nome: string;
  email: string;
  telefone: string;
  cpf: string;
  pais: string;
  criadoEm: string;
  /** Endereço da foto (R2 ou conta Google); nulo = iniciais. */
  foto: string | null;
};

type Acesso = {
  temSenha: boolean;
  temGoogle: boolean;
  sessoesAtivas: number;
  entrouEm: string | null;
};

const dataLonga = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  });

const dataHora = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });

/** Perfil do SuperAdmin no estilo TailAdmin: cards com rótulo e valor, edição em modal. */
export function TelaPerfilAdmin({
  usuario,
  acesso,
  fotosAtivas,
}: {
  usuario: Usuario;
  acesso: Acesso;
  /** O envio de fotos está configurado (R2). */
  fotosAtivas: boolean;
}) {
  const [modal, setModal] = useState<"dados" | "senha" | null>(null);
  const pais = paisPorCodigo(usuario.pais);
  const [primeiro, ...resto] = usuario.nome.trim().split(/\s+/);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight">Meu perfil</h1>
        <nav aria-label="Caminho" className="flex items-center gap-1.5 text-sm">
          <Link href="/admin" className="text-muted-foreground hover:text-foreground">
            Painel
          </Link>
          <ChevronRight className="size-4 text-muted-foreground" />
          <span aria-current="page">Perfil</span>
        </nav>
      </div>

      <section className="flex flex-col gap-6 rounded-2xl border bg-card p-5 lg:p-6">
        <h2 className="text-lg font-semibold">Perfil</h2>

        {/* Informações pessoais */}
        <Secao
          titulo="Informações pessoais"
          acao={
            <BotaoAcao icone={Pencil} onClick={() => setModal("dados")}>
              Editar
            </BotaoAcao>
          }
        >
          <div className="flex items-center gap-5">
            {usuario.foto || fotosAtivas ? (
              <CampoFoto
                url={usuario.foto}
                nome="seu perfil"
                ativo={fotosAtivas}
                onEnviar={salvarFotoAdmin}
                onRemover={removerFotoAdmin}
                className="size-20 shrink-0 rounded-full"
              />
            ) : (
              <span className="flex size-20 shrink-0 items-center justify-center rounded-full bg-primary-soft text-2xl font-semibold text-primary ring-1 ring-border">
                {iniciais(usuario.nome)}
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate text-lg font-semibold">{usuario.nome}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span>SuperAdmin</span>
                <span className="h-3.5 w-px bg-border" aria-hidden />
                <span className="flex items-center gap-1.5">
                  <Bandeira codigo={pais.codigo} />
                  {pais.nome}
                </span>
              </p>
            </div>
          </div>
          <Campos
            itens={[
              ["Nome", primeiro ?? "–"],
              ["Sobrenome", resto.join(" ") || "–"],
              ["E-mail", usuario.email],
              ["Telefone", telefoneTexto(usuario.telefone, usuario.pais) || "–"],
              ["CPF", usuario.pais === "BR" && usuario.cpf ? mascaraCpf(usuario.cpf) : "–"],
              ["Conta criada em", dataLonga(usuario.criadoEm)],
            ]}
          />
        </Secao>

        {/* Acesso */}
        <Secao titulo="Acesso">
          <Campos
            colunas={2}
            itens={[
              ["Papel", "SuperAdmin (dono do sistema)"],
              [
                "Forma de entrada",
                [acesso.temSenha && "E-mail e senha", acesso.temGoogle && "Google"]
                  .filter(Boolean)
                  .join(" e ") || "–",
              ],
              ["Entrou neste aparelho em", acesso.entrouEm ? dataHora(acesso.entrouEm) : "–"],
              [
                "Sessões ativas",
                acesso.sessoesAtivas === 1
                  ? "1 aparelho"
                  : `${acesso.sessoesAtivas} aparelhos`,
              ],
            ]}
          />
        </Secao>

        {/* Segurança */}
        <Secao titulo="Segurança">
          <Linha
            titulo="Alterar senha"
            descricao="Troque a senha do login do painel. Os outros aparelhos são desconectados."
            acao={
              <BotaoAcao icone={Pencil} onClick={() => setModal("senha")}>
                Alterar senha
              </BotaoAcao>
            }
          />
        </Secao>

        {/* Zona de perigo */}
        <Secao titulo="Zona de perigo">
          <SairDeTodos />
        </Secao>
      </section>

      {modal === "dados" && (
        <ModalDados usuario={usuario} onFechar={() => setModal(null)} />
      )}
      {modal === "senha" && <ModalSenha onFechar={() => setModal(null)} />}
    </>
  );
}

function Secao({
  titulo,
  acao,
  children,
}: {
  titulo: string;
  acao?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-6 rounded-2xl border p-5 lg:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">{titulo}</h3>
        {acao}
      </div>
      {children}
    </section>
  );
}

function Campos({
  itens,
  colunas = 3,
}: {
  itens: [string, string][];
  colunas?: 2 | 3;
}) {
  return (
    <dl
      className={
        colunas === 3
          ? "grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3"
          : "grid gap-x-8 gap-y-5 sm:grid-cols-2"
      }
    >
      {itens.map(([rotulo, valor]) => (
        <div key={rotulo} className="min-w-0">
          <dt className="text-sm text-muted-foreground">{rotulo}</dt>
          <dd className="mt-1.5 truncate font-medium">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function Linha({
  titulo,
  descricao,
  acao,
}: {
  titulo: string;
  descricao: string;
  acao: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-medium">{titulo}</p>
        <p className="text-sm text-muted-foreground">{descricao}</p>
      </div>
      {acao}
    </div>
  );
}

function BotaoAcao({
  icone: Icone,
  perigo,
  children,
  ...props
}: React.ComponentProps<typeof Button> & {
  icone: React.ComponentType<{ className?: string }>;
  perigo?: boolean;
}) {
  return (
    <Button
      variant="outline"
      className={`h-10 shrink-0 rounded-full px-4 shadow-xs ${perigo ? "text-destructive hover:bg-destructive/10 hover:text-destructive" : ""}`}
      {...props}
    >
      <Icone className="size-4" />
      {children}
    </Button>
  );
}

function SairDeTodos() {
  const router = useRouter();
  const [saindo, setSaindo] = useState(false);
  return (
    <Linha
      titulo="Sair de todos os aparelhos"
      descricao="Encerra o login do painel em todos os aparelhos, inclusive neste."
      acao={
        <BotaoAcao
          icone={saindo ? LoaderCircle : LogOut}
          perigo
          disabled={saindo}
          onClick={() =>
            notificar.confirmar({
              id: "sair-de-todos",
              mensagem: "Sair de todos os aparelhos?",
              descricao: "Você vai precisar entrar de novo no painel.",
              confirmar: "Sair de todos",
              aoConfirmar: async () => {
                setSaindo(true);
                await authClient.revokeSessions();
                router.replace("/admin/entrar");
                router.refresh();
              },
            })
          }
        >
          Sair de todos
        </BotaoAcao>
      }
    />
  );
}

// ------------------------------------------------------------------ Modais

function Rodape({ salvando, rotulo }: { salvando: boolean; rotulo: string }) {
  return (
    <div className="sticky bottom-0 z-10 flex flex-col-reverse gap-2 border-t bg-muted px-5 py-4 sm:flex-row sm:px-6">
      <DialogClose
        render={<Button type="button" variant="outline" size="lg" className="h-11 sm:flex-1" />}
      >
        Cancelar
      </DialogClose>
      <Button type="submit" size="lg" disabled={salvando} className="h-11 sm:flex-1">
        {salvando && <LoaderCircle className="animate-spin" data-icon="inline-start" />}
        {salvando ? "Salvando..." : rotulo}
      </Button>
    </div>
  );
}

function ModalDados({ usuario, onFechar }: { usuario: Usuario; onFechar: () => void }) {
  const [d, setD] = useState({
    name: usuario.nome,
    pais: usuario.pais,
    telefone: mascaraTelefone(usuario.telefone, usuario.pais),
    cpf: mascaraCpf(usuario.cpf),
  });
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvando, iniciar] = useTransition();
  const pais = paisPorCodigo(d.pais);
  const set = (k: keyof typeof d, v: string) => {
    setD((a) => ({ ...a, [k]: v }));
    setErros((e) => {
      const n = { ...e };
      delete n[k];
      return n;
    });
  };

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-md"
      >
        <ModalCabecalho
          tipo="editar"
          icone={User}
          titulo="Editar informações pessoais"
          descricao="Nome, país, telefone e CPF do SuperAdmin."
        />
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (salvando) return;
            iniciar(async () => {
              const r = await salvarPerfilAdmin(d);
              if (!r.ok) {
                setErros(r.erros ?? {});
                setErroGeral(r.mensagem);
                return;
              }
              notificar.sucesso("Perfil atualizado", "Suas informações foram salvas.");
              onFechar();
            });
          }}
        >
          <div className="flex flex-col gap-4 p-5 sm:p-6">
            {erroGeral && <Aviso tipo="erro">{erroGeral}</Aviso>}
            <CampoAcesso
              id="admin-perfil-nome"
              rotulo="Nome completo"
              icone={User}
              value={d.name}
              erro={erros.name}
              autoComplete="name"
              onChange={(e) => set("name", e.target.value)}
            />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="admin-perfil-pais" className="text-sm font-medium">
                País
              </label>
              <SelectNativo
                id="admin-perfil-pais"
                value={d.pais}
                onChange={(e) => {
                  const novo = e.target.value;
                  setD((a) => ({ ...a, pais: novo, telefone: mascaraTelefone(a.telefone, novo) }));
                }}
                prefixo={<Bandeira codigo={pais.codigo} />}
                className="h-11 rounded-xl bg-background/60 pl-3"
              >
                {PAISES.map((p) => (
                  <option key={p.codigo} value={p.codigo}>
                    {p.nome}
                  </option>
                ))}
              </SelectNativo>
            </div>
            <CampoAcesso
              id="admin-perfil-telefone"
              rotulo="Telefone (WhatsApp)"
              type="tel"
              inputMode="tel"
              value={d.telefone}
              erro={erros.telefone}
              prefixo={
                <span className="shrink-0 border-r border-border pr-2 text-sm text-muted-foreground">
                  +{pais.ddi}
                </span>
              }
              onChange={(e) => set("telefone", mascaraTelefone(e.target.value, d.pais))}
            />
            {d.pais === "BR" && (
              <CampoAcesso
                id="admin-perfil-cpf"
                rotulo="CPF"
                icone={IdCard}
                inputMode="numeric"
                value={d.cpf}
                erro={erros.cpf}
                placeholder="000.000.000-00"
                onChange={(e) => set("cpf", mascaraCpf(e.target.value))}
              />
            )}
            <p className="text-xs text-muted-foreground">
              O e-mail ({usuario.email}) é o login do painel e não muda aqui.
            </p>
          </div>
          <Rodape salvando={salvando} rotulo="Salvar alterações" />
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ModalSenha({ onFechar }: { onFechar: () => void }) {
  const [d, setD] = useState({ atual: "", nova: "", confirmar: "" });
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvando, iniciar] = useTransition();
  const set = (k: keyof typeof d, v: string) => {
    setD((a) => ({ ...a, [k]: v }));
    setErros((e) => {
      const n = { ...e };
      delete n[k];
      return n;
    });
  };

  function enviar() {
    const e: Record<string, string> = {};
    if (!d.atual) e.atual = "Informe a senha atual.";
    if (d.nova.length < SENHA_MINIMA)
      e.nova = `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`;
    else if (d.nova.length > 128) e.nova = "Senha muito longa.";
    if (d.confirmar !== d.nova) e.confirmar = "As senhas não são iguais.";
    if (Object.keys(e).length) {
      setErros(e);
      setErroGeral("Confira os campos destacados.");
      return;
    }
    // Pelo navegador (como no Perfil do cliente): assim o cookie da sessão renovada chega.
    iniciar(async () => {
      const { error } = await authClient.changePassword({
        currentPassword: d.atual,
        newPassword: d.nova,
        revokeOtherSessions: true,
      });
      if (error) {
        if (error.code === "INVALID_PASSWORD") {
          setErros({ atual: "Senha atual incorreta." });
          setErroGeral("Senha atual incorreta.");
        } else setErroGeral("Não foi possível alterar a senha agora.");
        return;
      }
      notificar.sucesso("Senha alterada", "Os outros aparelhos foram desconectados.");
      onFechar();
    });
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onFechar()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto p-0 sm:max-w-md"
      >
        <ModalCabecalho
          tipo="editar"
          icone={KeyRound}
          titulo="Alterar senha"
          descricao="Senha do login do painel administrativo."
        />
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!salvando) enviar();
          }}
        >
          <div className="flex flex-col gap-4 p-5 sm:p-6">
            {erroGeral && <Aviso tipo="erro">{erroGeral}</Aviso>}
            <CampoSenha
              id="admin-senha-atual"
              rotulo="Senha atual"
              value={d.atual}
              erro={erros.atual}
              autoComplete="current-password"
              onChange={(e) => set("atual", e.target.value)}
            />
            <CampoSenha
              id="admin-senha-nova"
              rotulo="Nova senha"
              value={d.nova}
              erro={erros.nova}
              dica={`Pelo menos ${SENHA_MINIMA} caracteres.`}
              autoComplete="new-password"
              onChange={(e) => set("nova", e.target.value)}
            />
            <CampoSenha
              id="admin-senha-confirmar"
              rotulo="Confirmar nova senha"
              value={d.confirmar}
              erro={erros.confirmar}
              autoComplete="new-password"
              onChange={(e) => set("confirmar", e.target.value)}
            />
          </div>
          <Rodape salvando={salvando} rotulo="Alterar senha" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
