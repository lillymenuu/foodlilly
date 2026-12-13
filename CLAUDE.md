@AGENTS.md

# foodlilly

SaaS de **precificação para negócios de alimentação** (food service): o cliente assina um plano e usa o sistema para calcular preços. Interface e textos em **português (pt-BR)**.

Referência de funcionalidades: plataforma.foodwise.app.br. Usar apenas como inspiração de funcionalidades. Nome, visual, layout e textos do foodlilly devem ser próprios.

## Perfis de acesso

- **Cliente**: cadastro, login, assinatura do plano (pagamento via Pix) e uso do sistema.
- **SuperAdmin** (dono do sistema): dashboard para gerenciar clientes e assinaturas (ativas, vencidas, pagamentos recebidos, bloquear e liberar acessos).

## Stack

- **Next.js 16** (App Router, pasta `src/`), **TypeScript**, **Tailwind CSS 4**
- **UI**: shadcn/ui (preset `base-nova`, sobre **Base UI**, não Radix: componentes usam a prop `render={<Link href="..." />}` em vez de `asChild`), ícones `lucide-react`, fonte **Outfit** (a do TailAdmin; Geist Mono para código). Gráficos do shadcn ou do Tremor no dashboard do SuperAdmin
  - Adicionar componentes com `npx shadcn@latest add <nome>` e traduzir para pt-BR os textos em inglês que vierem neles (sr-only, aria-label)

## Identidade visual

Visual no estilo do **TailAdmin** (fundo cinza bem claro, cards brancos com borda fina, menu lateral branco, azul da escala dele). Paleta em `src/app/globals.css` (tokens do tema; usar as classes, nunca hex soltos no código):

| Token | Cor | Uso |
|---|---|---|
| `primary` / `primary-strong` / `primary-soft` | `#3641F5` / `#2A31D8` / `#ECF3FF` | Azul (brand 600/700/50 do TailAdmin): botões, banners, item ativo, card de destaque |
| `highlight` / `highlight-strong` / `highlight-soft` | `#F79C18` / `#E0811B` / `#FDECCD` | Laranja âmbar (destaque secundário): `<Button variant="highlight">`, ícones, avisos suaves |
| `background` / `card` / `border` | `#F9FAFB` / `#FFFFFF` / `#E4E7EC` | Fundo da página / cards / bordas |
| `foreground` / `muted-foreground` | `#1D2939` / `#667085` | Texto / texto secundário |
| `success` / `destructive` | `#027A48` / `#B42318` | Verde e vermelho (tons 700, legíveis sobre os fundos suaves) |
| `chart-1` / `chart-2` | `#465FFF` / `#86A4FF` | Gráficos de 1 ou 2 séries (azul × azul-claro, **par validado**; o azul-claro tem pouco contraste: sempre com legenda e valor no fim da linha). `#465FFF` também é o quadrado do logo (`sidebar-primary`) |

- **Contraste:**
  - Laranja sempre com texto escuro (`text-highlight-foreground`), nunca com texto branco. Laranja sobre branco só em ícones.
  - Sobre o azul, texto branco translúcido no mínimo `/85`. Texto laranja sobre o azul usa `text-highlight-soft`.
  - Não usar `#465FFF` como fundo de banner com texto translúcido: por isso o `primary` é o `#3641F5`.
- **Modo escuro:** fica para depois (o bloco `.dark` foi removido do CSS).

## Estrutura das telas

- `src/app/page.tsx`: página inicial pública (landing: topo, lucro de cabeça × de verdade, 3 passos com simulador, recursos, teste de 7 dias, planos, dúvidas). Peças em `src/components/landing/`. Sem números de clientes ou depoimentos inventados. **Textos editáveis pelo SuperAdmin** (`/admin/landing`): tipo, padrão, limites e zod em `src/config/landing.ts` (`ConteudoLanding`, `LANDING_PADRAO`, `mesclarLanding`: seção salva inválida volta ao padrão; `{dias}` e `{preco}` trocados por `preencher`), gravados em `configuracoes.landing` (jsonb, nulo = padrão). A página continua estática: `obterLanding()` (`src/lib/landing.ts`) usa `"use cache"` + `cacheTag("landing")`, e salvar chama `updateTag`. Ícones e números do exemplo continuam no código.
- Páginas públicas: `/`, `/entrar`, `/cadastro`, `/termos`, `/privacidade` e `/admin/entrar` (lista em `src/proxy.ts`); o resto exige login.
- `src/app/(app)/`: área logada do cliente, com `layout.tsx` (menu lateral + cabeçalho com breadcrumb)
  - Cabeçalho no estilo TailAdmin (`src/components/cabecalho-app.tsx`), sem busca e sem modo escuro: botão do menu com borda, breadcrumb, selo do acesso (a partir de `lg`), **sino** (`SinoNotificacoes`, por enquanto vazio; vai mostrar as novidades publicadas pelo SuperAdmin) e **menu do usuário** (`MenuUsuarioApp` via `UsuarioCabecalho` em `sessao-app.tsx`: foto do perfil ou iniciais, nome e e-mail, Meu perfil, Assinatura, Suporte pelo WhatsApp das `configuracoes` (só se houver), Sair). O usuário e o Sair saíram do rodapé do menu lateral (lá ficou só Assinatura).
- **Navegação: fonte única em `src/config/navegacao.ts`.** Menu lateral (`app-sidebar.tsx`), breadcrumb (`app-breadcrumb.tsx`) e páginas centrais dos módulos (`modulo-hub.tsx`) leem dela. Tela nova = item no config + `page.tsx` na rota.
  - Módulos: Dashboard, Capacitação, Precificar, Estoque, Financeiro, Produção (Beta: Ficha de produção pronta), Checklists, Modo funcionário, Novidades. Assinatura fica no rodapé do menu.
  - **Rotas de módulos com subpáginas usam o prefixo `modulo-`**: pastas e URLs `/modulo-precificacao`, `/modulo-estoque`, `/modulo-financeiro`, `/modulo-producao`, `/modulo-funcionario` (ex.: `/modulo-precificacao/custeio`). Os endereços antigos redirecionam (`next.config.ts`).
  - Módulo com subpáginas tem página central (`<ModuloHub href="/modulo" />`) com cards; `grupo` separa seções; `bloqueado: true` mostra cadeado e "Em breve", sem link nem página.
  - Subpáginas ainda vazias usam `<EmBreve href="..." />` (título e descrição vêm do config).
  - `dashboard/` (antigo Início): painel no estilo TailAdmin com dados reais (sem cards de módulos: o menu já leva a eles). Saudação + selos do plano; indicadores (produtos precificados, saldo em contas, receitas do mês × anterior, itens para repor); margem por produto (barras com a linha da meta; no celular, deitadas); "Produtos na meta" (arco: % com margem ≥ `margem_meta`); receitas × despesas de 12 meses (`--chart-1` × `--chart-2`); situação do estoque; últimos lançamentos. Leitura em `dashboard/dados.ts` (`carregarDashboard`), gráficos em `graficos.tsx`; cada bloco tem estado vazio com link. `Indicador` (`src/components/indicador.tsx`) e `graficos-base.tsx` (eixos, tooltip, abas) são os mesmos do painel do SuperAdmin.
  - Print de página inteira (Playwright `fullPage`) no celular não mostra as barras/áreas do Recharts; conferir com print da área visível.
- **Largura:** o layout limita o conteúdo a `max-w-6xl`. Telas com a largura inteira usam `<LarguraTotal>` (`src/components/largura-total.tsx`, com `100cqw` do `@container` no `SidebarInset`), na página ou num `layout.tsx` da rota: Dashboard, central de Precificar, Dados de entrada, Custeio, Equipamentos, Insumos, Receitas, Relatórios, Simulador, Tabela nutricional, Estoque de insumos, Estoque de preparações, Estoque de produtos, Posições, Transferências, Controle de estoque, Lista de compras, Etiquetas, Ficha de produção e todo o Financeiro.
- Menu: só um módulo aberto por vez; no celular, escolher uma subpágina fecha a gaveta. Largura de 15rem (`SIDEBAR_WIDTH`), submenu sem recuo à direita: o maior nome ("Simulador de promoções") cabe inteiro; nome novo maior que ele precisa ser conferido.
- Menu recolhido no estilo TailAdmin (em `ui/sidebar.tsx`, vale para cliente e painel): 90 px de largura, ícones de 24 px em quadrados de 48 px centralizados, nome do grupo vira "•••" e só o primeiro elemento do botão (ícone ou avatar) aparece.
- Inspiração das funcionalidades: menu da referência. Nomes de marca dela não são usados (ex.: "Deu Check" virou "Checklists").
## Telas com dados (padrão)

Referência: `src/app/(app)/modulo-precificacao/dados-de-entrada/`.

Peças compartilhadas (usar em toda tela nova desse tipo):
- `src/components/formulario/index.tsx`: `BannerFormulario` (título + progresso + Salvar), `CardGrupo` (grupo recolhível com progresso), `CampoNumero`, `InputUnidade`, `Dica`, `Aviso`, `BarraSalvarCelular`, `ModalSalvo`.
- `src/components/formulario/use-campos-numericos.ts`: estado dos campos (texto, erros, valores, formatação ao sair do campo).
- `src/lib/campos.ts` (tipo `Campo`, `campoMoeda` — já com máscara de dinheiro), `src/lib/numero-br.ts` (vírgula, R$, %, `mascaraMoeda`, `mascaraMilhar` para pesos/quantidades: "2700" -> "2.700"), `src/lib/validacao.ts` (`esquemaNumeros` zod, `errosPorCampo`).

Em cada tela:
- `campos.ts`: definição dos campos (rótulo, dica, unidade, padrão, limites). Tela, validação e banco leem daqui.
- `page.tsx` (Server Component): `<Suspense>` + componente async que chama `await connection()` e lê o banco (exigência do Cache Components).
- `actions.ts` (`"use server"`): valida com **zod**, obtém o negócio com `obterNegocioAtualId()` (nunca confiar em id vindo do navegador), grava com `db.batch([...])` e chama `refresh()`.
- Formulário (Client Component): números em pt-BR (vírgula), erro por campo, botão Salvar desabilitado sem alterações, barra fixa no rodapé no celular, modal de sucesso.
- **Negócio atual:** `obterNegocioAtualId()` em `src/lib/negocio-atual.ts` lê a sessão e devolve o negócio do usuário (com o acesso vencido, manda para `/assinatura`). Ver a seção Acesso.
- **Tabelas:** `negocios` (o cliente), `dados_entrada` e `custeio` (1 linha por negócio), `custos_extras` (lista, substituída inteira a cada salvamento), `equipamentos`, `funcionarios`, `insumos`, `categorias_insumo`, `fichas`, `ficha_itens` e `categorias_ficha` (cadastros; categoria com `sistema = true` não pode ser editada/excluída; excluir categoria com insumos exige mover para outra). Toda tabela de dados do cliente tem `negocio_id`.
- **Insumos** (`modulo-precificacao/insumos/`): lista com **paginação de 15 cards** (`Paginacao` do estoque; busca e ordem voltam à página 1; trocar de página rola até o topo da lista).
- **Telas de cadastro (lista + criar/editar/excluir):** referências `modulo-precificacao/equipamentos/`, `/funcionarios/` e `/insumos/` (abas, categorias, modal dentro de modal, código de barras). Peças em `src/components/cadastro/index.tsx` (`BannerCadastro` com busca/ordenar/novo, `CardCadastro`, `VazioCadastro`, `ModalFormulario`, `CampoModal`, `ModalExcluir`); cabeçalho colorido dos modais em `src/components/modal-cabecalho.tsx` (novo = laranja, editar = azul, excluir = vermelho); itens padrão com `garantirItensPadrao` (`src/lib/itens-padrao.ts`); busca/iniciais em `src/lib/texto.ts`. Actions sempre filtram por `negocio_id` ao editar/excluir. Itens padrão são criados na primeira visita e a data fica no negócio (`equipamentos_padrao_em`), para não recriar o que o cliente excluiu.
- **Seletores:** usar sempre `SelectNativo` (`src/components/cadastro/select-nativo.tsx`), nunca `<select>` solto. Apesar do nome, é uma lista própria (Base UI) no visual dos menus (abre abaixo do campo, cantos arredondados, ✓ no escolhido, animação suave), mas recebe `<option>`/`<optgroup>`, `value` e `onChange(e)` com `e.target.value` como o nativo. Opção de valor vazio que começa com "Selecione"/"Escolha" é só dica (apagada no campo, fora da lista); `prefixo` põe algo à esquerda (ex.: bandeira do país).
- **Datas:** usar sempre `CampoData` (`src/components/campo-data.tsx`), nunca `<input type="date">`. Mesma forma do nativo (`value` "AAAA-MM-DD", vazio = sem data; `onChange(e)` com `e.target.value`; `min`/`max`; `id` vai para o campo), digitação com máscara dd/mm/aaaa (dígito a mais é ignorado) e calendário próprio no visual dos seletores (abre abaixo, cantos arredondados, animação suave, hoje com anel, escolhido em `primary`, "Hoje" no rodapé, setas do teclado). Clicar no campo abre o calendário e mantém o foco nele; o botão do ícone leva o foco ao dia. Data e hora: `CampoDataHora` (valor "AAAA-MM-DDTHH:MM", hora digitada ao lado). No estoque, o nome `CampoData` já existe em `_comum/campos.tsx`: lá ele é importado como `EntradaData`.
- **Notificações:** `notificar.sucesso(titulo, descricao)` (também `.erro`, `.info`) de `src/components/notificacoes.tsx` mostra um aviso flutuante no topo, centralizado, que some em 4 s (Sonner, estilizado com a paleta). Usar após criar/editar/excluir; não usar faixas fixas na página para confirmar ações. Para confirmar descarte/saída, `notificar.confirmar({ id, mensagem, confirmar, cancelar, aoConfirmar })` (aviso com botões), nunca `window.confirm`.
- O banco do Neon é o **mesmo** em local e produção, e o dono do projeto também salva dados pelo site. Testes automatizados que gravam no banco: antes de começar, conferir se já existem dados (ex.: `atualizado_em`) e **não sobrescrever nem apagar dados que não foram criados pelo teste**; se o banco estiver vazio, apagar ao final o que o teste criou.

## Receitas e produtos (fichas técnicas)

Pasta `src/app/(app)/modulo-precificacao/receitas/`. Rotas: central `/receitas`, listas `/receitas/massas|recheios|produtos`, nova `/receitas/[tipo]/nova`, ficha `/receitas/ficha/[id]` (ficha salva abre só para visualizar, com campos travados; o botão "Editar" ou o lápis ao lado do nome libera a edição, com Cancelar/Salvar; ficha nova já abre editando), categorias `/receitas/categorias` (abas massas, recheios, produtos e insumos; `?tipo=` abre a aba).

- **Ficha em modal sobre a lista** (rotas interceptadas + slot paralelo): `receitas/layout.tsx` renderiza `{modal}`; `@modal/(.)ficha/[id]` e `@modal/(.)[tipo]/nova` abrem o editor no `ModalRota` (`modal-rota.tsx`) quando se navega a partir da lista ("Novo" e "Ver ficha técnica", em massas, recheios e produtos); `@modal/default.tsx` e `@modal/[...resto]` devolvem `null`. Link direto ou recarregar abre a página inteira. O conteúdo das duas formas vem de `conteudo-editor.tsx`. No modal (`useEmModal`), salvar ou excluir fecha voltando no histórico (a lista já vem atualizada pelo `refresh()`); fechar com alterações pede confirmação. **Cuidados:** o Next guarda o modal fechado escondido (Activity), então o `ModalRota` abre só quando o endereço é de ficha e renderiza o editor só enquanto aberto; o formulário do editor tem id único (`useId`) para não haver dois `form-ficha` na página.
- Tabelas: `fichas` (tipo massa/recheio/produto), `ficha_itens` (composição: ingrediente, embalagem, receita, produto, mão de obra, equipamento; uma referência por linha, cascade ao excluir o item referenciado) e `categorias_ficha` (por tipo; ao excluir, as fichas vão para outra categoria escolhida ou ficam sem categoria).
- **Custos não ficam gravados**: são calculados por `calculo.ts` (mesmo código no servidor e no navegador). Fórmulas conferidas com fichas reais da referência:
  - mão de obra = salário ÷ (dias × horas × 60) × minutos; equipamento elétrico = kW × h × R$/kWh; a gás = kg/h × h × (R$ botijão ÷ kg)
  - insumo = quantidade × custo real da unidade (com perda); receita/produto vinculado = gramas ÷ peso total × custo total, ou, com **Unidade** no modal do item (`ficha_itens.em_unidades`), unidades ÷ rendimento × custo total (1 un. ≈ peso total ÷ rendimento; `fracaoDaRef` em `calculo.ts`, mesma regra na nutrição)
  - CMV = só ingredientes, sem embalagens (inclusive os das fichas vinculadas)
  - produto (só produtos têm margem e preço; a ficha de receita mostra só custos, como na referência): fabricação = custo/porção × (1 + % de custo fixo do Custeio) (acréscimo, não divisão: conferido com 5,40 × 1,432 = 7,73); preço = fabricação ÷ (1 − margem − imposto − taxa do crédito); revenda = fabricação ÷ (1 − margem revenda − imposto); marketplace = preço ÷ (1 − taxa do app)
- **Embalagem no preço** (produto; card Embalagens da ficha; colunas `embalagem_no_preco`, `embalagem_cobranca`, `margem_embalagem`; vale só a embalagem da própria ficha):
  - desligado: a embalagem sai do custo, não entra no preço (venda no balcão);
  - "Com a margem do produto" (padrão): entra no custo como os outros itens;
  - "Repassar ao cliente": sai do custo do produto e volta somada ao preço como embalagem ÷ (1 − imposto − taxa do crédito − margem da embalagem), sem custo fixo. Fabricação = produto com custo fixo + embalagem; lucro = lucro do produto + margem da embalagem.
- Lista (`lista-fichas.tsx`): Grade | Lista (lembrada no navegador), **paginação de 15** nas duas (busca, ordem, favoritos e categoria voltam à página 1). Grade com até **5 colunas** (mesmos pontos dos Insumos: `sm:2 lg:3 min-[1100px]:4 xl:5`); o card cabe em ~190 px: favoritar e duplicar como ícones na faixa azul, preço no 1º app de entrega com "+N" (demais no `title`) abaixo do nome, Custo/Venda/Margem (ou Peso/Custo/kg/Custo/un.) em linhas, "Ver ficha técnica" na largura toda e faixa da margem (`classificarMargem`).
- Classificação da margem (`classificarMargem` em `calculo.ts`): abaixo de 35% Ruim (card da margem em vermelho), 35–40% Regular, a partir de 40% Boa, 60% Ótima e 90% Excelente (Ótima e Excelente com brilho animado na barra, utilitário `animate-brilho` em `globals.css`, parado com `prefers-reduced-motion`).
- Vínculos circulares são bloqueados (`dependentesDe`) no editor e no servidor.
- **Cadastro rápido de insumo:** no modal de adicionar ingrediente/embalagem (`modal-item.tsx`), "Não encontrou? Cadastrar novo insumo" abre o `ModalInsumo` por cima, já com o texto da busca no nome (embalagem já vem com a categoria de sistema). `criarInsumo` devolve o `id` e o insumo novo fica selecionado (mostrado localmente até o `refresh()` trazer a lista nova). `montarEditor` entrega as `categoriasInsumo`.
- Receita (massa/recheio): seletor Massa | Recheio na ficha (troca zera a categoria; produto não troca de tipo); categoria e peso total obrigatórios; **tempo de preparo é calculado** = minutos de mão de obra + equipamentos (gravado em `tempo_preparo_min`).
- **Foto** no cabeçalho da ficha (`CampoFoto`, ao lado do nome; gravada na hora, sem depender do Salvar; ficha nova só depois de salva). Ver a seção Fotos.
- Pendente: PDF da ficha, compartilhar, "meta de vendas".

## Custeio: Resumo financeiro

- Banner e card do Resumo ficam lado a lado a partir de `xl` (grid 3fr/2fr em `form-custeio.tsx`); abaixo disso, um embaixo do outro. O aviso de alíquota crítica (`AvisoCustoFixo`) fica abaixo dos dois.
- "Ver detalhes" abre um modal (`custeio/modal-resumo.tsx`) no estilo dos Relatórios: indicadores animados (receita, custos fixos, margem líquida, alíquota), barra "para onde vai a receita" com as marcas de 20% (atenção) e 30% (limite), rosca por grupo ligada aos cards, ranking dos maiores custos e uma dica conforme a situação. Grupos usam `--serie-1..5` pela ordem fixa do Custeio.
- Números que sobem: `NumeroAnimado` / `useContagem` em `src/components/numero-animado.tsx` (usados também nos Relatórios).

## Relatórios (`modulo-precificacao/relatorios/`)

- Lê os produtos com preço calculado (`carregarTudo`), valores por 1 unidade vendida: preço, custo = custo de fabricação, lucro = preço − custo, margem da ficha. Produtos sem preço válido ficam de fora (aviso na tela).
- Abas: Visão geral (indicadores, maior/menor margem, lista com filtro pela meta), Composição de custos (rosca + cards; passar o mouse num card destaca a fatia; variância e desvio padrão populacionais da margem) e Análise (margem por produto com linha da meta; preço = custo + lucro). "Baixar relatório" gera **PDF** A4 paisagem no navegador (`pdf.ts`, jspdf + jspdf-autotable, carregados só ao clicar): página 1 com Resumo financeiro, Composição de custos, Destaques e Análise estatística; depois a tabela "Detalhamento dos produtos" (peso, rendimento, custo de fabricação, preço, revenda, um preço por app de entrega com a taxa, preço/kg, margem R$ e %, nº de receitas); rodapé com o nome do negócio, data e "página / total". Cores do PDF em RGB espelhando `globals.css`.
- **Margem meta**: coluna `negocios.margem_meta` (padrão 30), editada pelo lápis do indicador (`salvarMargemMeta`).
- Gráficos: shadcn `chart` (Recharts 3). Cores por categoria em `--serie-1..5` (`globals.css`, utilitários `bg-serie-N`), ordem **validada para daltonismo** com o validador de paletas: não reordenar nem trocar sem validar. Legenda sempre visível; animações respeitam `prefers-reduced-motion`.

## Simulador de promoções (`modulo-precificacao/simulador/`)

- Combo com **produtos do catálogo** (fichas de produto; custo de 1 unidade = custo de fabricação da ficha, `custoPorcao × (1 + alíquota fixa)`, e a parte de embalagem) e **itens industrializados** (nome + custo, comprados prontos), com quantidade − / +. Preço do combo com máscara de dinheiro; "Vendidos separados" soma os preços das fichas e mostra o desconto.
- Conta em `calculo.ts` (puro): sobra = preço − custos − imposto − maquineta; **margem = sobra ÷ preço** (a mesma da ficha); preço para a **margem meta** do negócio (`negocios.margem_meta`, a dos Relatórios) = custo ÷ (1 − meta − imposto − taxa), com "Usar este preço"; apps = preço ÷ (1 − taxa do app).
- Custo do produto = `preco.fabricacao` da ficha, que já segue a **embalagem no preço**: fora do preço, a embalagem não entra; repassada, ela fica fora do custo com meta e soma ao preço meta como embalagem ÷ (1 − imposto − taxa − margem da embalagem), igual à ficha. Resultado ao vivo (sem botão "Calcular").
- Taxas vêm de Dados de entrada; "Alterar taxas" muda só a simulação. Barra "Para onde vai o dinheiro" com `--serie-1..5` na ordem fixa.
- Tabela `simulacoes` (nome, `itens` jsonb `ItemSimulacao`, preço, imposto/taxa só quando diferentes das do negócio). Custos **não** ficam gravados: ao abrir, vêm das fichas atuais. Nome vazio salva como `Simulacao_DDMMAAAA_HHMM`. Modal "Simulações salvas" (abrir, excluir).
- Compartilhar: Copiar resumo, Enviar pelo aparelho (`navigator.share`; sem ele, copia) e Baixar arquivo em PDF (jspdf, A4 retrato) ou Excel (`exceljs`, com fórmulas e formato R$), em `simulador/arquivos.ts`, bibliotecas carregadas só ao clicar.

## Tabela nutricional (`modulo-precificacao/tabela-nutricional/`)

- **Insumo:** seção recolhível "Informação nutricional" no `ModalInsumo` (`insumos/secao-nutricao.tsx`), por 100 g/ml, do **rótulo** ou da **TACO** (busca preenche os campos, editáveis). Gravada em `insumos.nutricao` (jsonb `NutricaoInsumo`); campos vazios = 0; energia vazia = calculada (4/4/9, fibra 2: Anexo XXII). Insumo em unidade/cm/m pede o peso de 1 unidade em g; ml = g.
- **TACO** 4ª ed. em `src/data/taco.json` (gerado dos CSVs de raulfdm/taco-api, MIT), lido por `src/lib/taco.ts` só ao abrir a busca. A TACO não tem açúcares (só os açúcares puros vêm preenchidos).
- **Cálculo** em `src/lib/nutricao.ts` (servidor e navegador): soma ingredientes (embalagens não) e receitas vinculadas (gramas ÷ peso total); por 100 g = total ÷ peso total da ficha. Pendências: insumo sem dados, sem peso da unidade, ficha sem peso total. `linhasTabela` aplica o arredondamento (IN 75 Anexo III) e os valores não significativos (Anexo IV); VDR do Anexo II (trans 2 g); lupa pelo Anexo XV (sólido 15 g/6 g/600 mg; líquido 7,5/3/300), **só sugerida**: o cliente marca à mão.
- Porções do Anexo V em `src/config/porcoes-anvisa.ts` (seleção para food service + "Outro"), com `sugerirCategoria` pelo nome. Configuração do produto em `fichas.tabela_nutricional` (jsonb `ConfigTabela`: categoria, porção, medida caseira, porções por embalagem, líquido, lupa).
- Telas: lista (prontos × faltam dados, com "Completar" abrindo o `ModalInsumo`) e `/[id]` (porção + lupa à esquerda, prévia à direita). "Imprimir" copia só o rótulo para um iframe com os estilos e classes de `<html>`/`<body>` (`imprimir.ts`); CSS de impressão na página não funcionou por causa do layout com rolagem.
- Aviso na tela: produto preparado e vendido no próprio estabelecimento não é obrigado a ter tabela (IN 75, Anexo I, item 3).

## Financeiro (`modulo-financeiro/`)

- **Contas** (`/modulo-financeiro/contas`, "Configurações financeiras"): tabela `contas_bancarias` (nome, tipo: corrente/poupança/carteira digital/pagamento/outro, saldo inicial que pode ser negativo, data do saldo inicial, padrão, cor do cartão). **Uma conta padrão por negócio** (índice único parcial): a primeira é sempre a padrão; a padrão só deixa de ser quando outra é marcada; ao excluir a padrão, a mais antiga vira padrão.
- Tela: banner com as abas Contas bancárias, Categorias e Fornecedores (as duas últimas com cadeado até existir conta; ainda "Em breve"), boas-vindas com 3 passos e modal "Vamos configurar juntos" quando não há contas, cartões no estilo cartão de banco (cores `--cartao-*` em `globals.css`), menu ⋮ com Editar, Definir como padrão e Excluir.
- **Categorias** (aba da mesma tela; `?aba=categorias` abre nela; liberada quando há conta): 6 grupos (Recebimentos, Gastos operacionais, Variáveis, Pessoas, Impostos, Aquisições). Tabela `categorias_financeiras`: **principais** com `chave` do catálogo (`contas/catalogo-categorias.ts`; fixas, só entram pelas Sugestões, não são renomeadas; alimentarão CMV e DRE) e **subcategorias** com `pai_id` (livres: criar, renomear, excluir; nome único dentro da principal). Excluir uma principal leva as subcategorias. Padrão Vendas → Revendas criado na primeira visita com conta (`garantirCategoriasPadrao`, data em `negocios.categorias_financeiras_padrao_em`). Modal de Sugestões: busca, principal com checkbox (ou "já adicionada"), subcategorias sugeridas que ainda não existem.
- **Fornecedores** (aba da mesma tela; `?aba=fornecedores`): tabela `fornecedores` (nome, telefone só dígitos, documento CPF/CNPJ sem máscara, e-mail, observações). CPF e CNPJ validados pelos dígitos verificadores, **inclusive o CNPJ alfanumérico** (em vigor desde julho de 2026: letras nas 12 primeiras posições, valor = ASCII − 48) em `src/lib/cadastro.ts` (`cnpjValido`, `mascaraDocumento`, `documentoValido`). Lista com busca (nome, e-mail, observações; telefone e documento pelos dígitos), modais de novo/editar, ver detalhes (com link do WhatsApp) e excluir.
- **Saldo atual** (`modulo-financeiro/saldos.ts`, `saldosDasContas`) = saldo inicial + recebimentos **pagos** − gastos **pagos**, só de lançamentos a partir de `data_saldo_inicial`. Conta com lançamentos não pode ser excluída; categoria (ou subcategoria dela) usada em lançamento também não.
- **Gastos e recebimentos** (`/modulo-financeiro/gastos-recebimentos`; `/lancamentos` e `/modulo-gestao-financeira/*` redirecionam): tabela `lancamentos` (conta, grupo, **subcategoria** obrigatória, data, valor sempre positivo, descrição, fornecedor reconhecido pelo nome ou nome livre, forma de pagamento, `pago`, série). Recebimentos entram, os outros 5 grupos saem (`ehEntrada`). Período e conta pelo endereço (`?inicio=&fim=&conta=`, padrão: mês atual); aba do grupo, busca, situação (pago/pendente/vencido = pendente com data passada) e categoria filtram no navegador. Indicadores: saldo atual (todas ou a conta), receitas e despesas do período (pago + a pagar), resultado.
- **Modal de lançamento:** tipo em abas, conta (padrão pré-selecionada), categoria e subcategoria com **salvas + sugestões do catálogo + "Nova subcategoria"** (as escolhidas nas sugestões ou digitadas são criadas ao salvar, em `resolver()` de `actions.ts`). Abas do tipo em grade (3 por linha no celular, 6 no computador, nomes curtos), sem rolagem. Painel de repetição em `painel-repeticao.tsx`: intervalo **mensal** (mesmo dia; `somarMeses` usa o último dia do mês quando falta), **quinzenal** (+15 dias) ou **semanal** (+7), quantidade com − / + (`MAXIMO_VEZES`: parcelas 48; recorrência 12 meses, 24 quinzenas ou 52 semanas) e prévia das datas e valores. **Parcelar** divide o total (centavos de sobra na 1ª); **Personalizar parcelas** edita valor, data e pago de cada uma (o total vira a soma; "Dividir o total igualmente" redistribui). **Recorrente** repete o valor. Mesmo `serie_id`; sem personalizar, "já pago" vale só para o 1º. Editar altera só aquele lançamento; excluir pode levar os próximos não pagos da série.
- **DRE** (`/modulo-financeiro/dre`): montada dos `lancamentos` pela **categoria principal** (`chave` do catálogo), contas puras em `dre/calculo.ts` (`montarDre`). Receita bruta (vendas) − impostos sobre vendas = receita líquida − CMV = lucro bruto − custos de venda e entrega = margem de contribuição − despesas fixas (folha, encargos, freelancers, ocupação, administrativo, marketing, manutenção, taxas e licenças) = resultado operacional + receitas não operacionais − investimentos (equipamentos, investimentos, financiamentos) = resultado líquido. **Porcentagens sobre a receita bruta**; ponto de equilíbrio = despesas fixas ÷ margem de contribuição %. Período, conta e regime pelo endereço (`?inicio=&fim=&conta=&regime=competencia`; padrão: mês atual, todas as contas, **só pagos**); comparação com o período anterior (`periodoAnterior`: meses inteiros antes ou os mesmos dias antes). Abas Visão geral (saúde com as referências de `REFERENCIAS`: CMV até 35%, margem de contribuição a partir de 50%, fixas até 30%, margem operacional a partir de 10%; cascata da receita ao resultado em `cascata.tsx`, deitada no celular; despesas fixas; curva ABC dos gastos variáveis por categoria ou fornecedor) e DRE detalhada (tabela com subcategorias, % da receita, anterior e variação).
- **Peças comuns das análises** (`modulo-financeiro/_comum/`): `tipos.ts` (`LancamentoAnalise`, `Regime`, `filtrarRegime`), `dados.ts` (server-only: `lerFiltros` lê `?inicio=&fim=&conta=&regime=`, `listarContasAnalise`, `carregarLancamentosAnalise` com a chave da principal), `periodo.tsx` (`useFiltros`, `PainelPeriodo`: atalhos de período, Só pagos | Pagos e a pagar, conta, datas, Filtrar e um espaço para ações) e `pecas.tsx` (`Bloco`, `Legenda`, `Variacao`, `SemDados`, `moedaCurta`, `CORES_FLUXO`: entradas `--chart-1`, saídas `--highlight-strong`). DRE e Gráficos e relatórios usam todas.
- **Gráficos e relatórios** (`/modulo-financeiro/relatorios`): contas puras em `relatorios/calculo.ts` (`serie` por dia/semana/mês conforme o período, `porGrupo`, `porSubcategoria` com o anterior, `saldoDiario` realizado × projetado, `ritmo`, `pistaDeCaixa`, `alertas`). `page.tsx` calcula o saldo no início do período (saldo inicial + pagos desde `data_saldo_inicial`), contas abertas no meio dele e os lançamentos anteriores ao saldo inicial (ignorados no saldo). Abas: **Visão geral** (receitas, despesas, resultado, margem; entradas × saídas; rosca por grupo; maiores gastos, recebimentos e formas), **Fluxo visual** (Sankey receitas → caixa → grupos, com "Saldo das contas" quando as saídas passam as entradas e "Sobra"; no celular rola para o lado), **Análise temporal** (médias por dia × anterior, saldo realizado e projetado com os pendentes (vencidos entram hoje), calendário clicável, dias da semana, ritmo de gastos com a média, quanto tempo o saldo dura), **Despesas e alertas** (alertas, evolução, sobrou/faltou, categorias × anterior, detalhamento diário) e **Indicadores** (CMV, margem de contribuição, gastos fixos e lucratividade com `REFERENCIAS` da DRE, ponto de equilíbrio, margem de segurança, sensibilidade e resumo). "Exportar" gera PDF ou Excel com os desenhos do Controle de estoque (`relatorioFinanceiro` em `exportar.ts`, `Relatorio` com tipo `"financeiro"`).
- Pendentes: Transferências entre contas, dividir transação, exportar/importar, exportar a DRE.

## Estoque de insumos (`modulo-estoque/insumos/`)

- **Usa os insumos do Precificar** (nome, categoria, unidade e preço de referência vêm de `insumos`; alterar lá). Insumo sem cadastro no estoque aparece como "Cadastro pendente" com "Concluir cadastro"; "Novo" escolhe entre os pendentes.
- Tabelas: `estoque_itens` (1 por insumo: posição padrão, mínimo manual/automático), `estoque_lotes` (cada entrada é um lote: código, validade, posição, saldo, custo unitário com 6 casas, data de entrada), `estoque_movimentos` (histórico: compra, ajuste de entrada, uso, perda, vencimento, ajuste de saída, transferência; responsáveis = ids de `funcionarios`) e `posicoes_estoque` (criadas dentro dos modais; nome único por negócio). Excluir o insumo leva o estoque dele (cascade).
- Regras em `tipos.ts`: saldo = soma dos lotes; valor = Σ saldo × custo; situação: até o mínimo (ou zerado) = Crítico, até o ponto de pedido = Atenção, acima = Adequado; nível = saldo ÷ ponto de pedido. Mínimo automático: consumo (uso + perda + vencimento) dos últimos 30 dias ÷ 30; mínimo = 7 dias, pedido = 14 dias.
- Operações em `operacoes.ts` (recebem o `negocioId`; testáveis fora do Next) e `actions.ts` só as embrulha com a sessão e o `refresh()`. Baixa automática por FIFO (data de entrada); manual escolhe o lote. Transferência move o lote inteiro ou divide em um lote novo no destino. Ajuste de entrada entra pelo custo médio (sem saldo, pelo preço do insumo). Compra **não** altera o preço do insumo no Precificar.
- Tela: grade de até 5 colunas (a partir de `xl`), com **paginação de 20 itens** (grade e lista; busca, filtro e ordem voltam à página 1) e cards compactos (selo da situação, número grande, nível com Mín/Ped, valor, Repor/Baixa/Transferir, Ver detalhes) ou lista (lembrada no navegador), filtros Todos/No estoque/Para repor/Pendentes, aviso de lote vencido ou vencendo em 7 dias. Detalhes: lotes, últimas 50 movimentações, Configurar e Remover do estoque.
- **Código compartilhado** do estoque em `modulo-estoque/_comum/` (tipos, operações, actions, campos, modais, `pecas.tsx` e `dados.ts` com `carregarCadastros(negocioId, "insumo" | "ficha")`). `estoque_itens` aponta para **um** de `insumo_id` ou `ficha_id` (check `num_nonnulls = 1`).
- Pendentes: multi-seleção, página Responsáveis, foto nos cards de produto.

## Estoque de preparações e de produtos (`modulo-estoque/preparacoes/` e `/produtos/`)

- **Mesma tela** para os dois: `_comum/tela-fichas.tsx` (`TelaEstoqueFichas alvo="preparacao" | "produto"`, textos e ícone em `CONFIG`), modais em `_comum/modais-ficha.tsx`, dados em `_comum/dados-fichas.ts` (`carregarEstoqueFichas`). Preparações = fichas de massa/recheio; produtos = fichas de produto.
- Produtos: consumo com tipos de venda (`CONSUMOS_PRODUTO`), **ID do pedido** e observação (gravados juntos em `estoque_movimentos.observacao`: "Pedido X · obs"). A produção de um produto também baixa os **produtos vinculados** (do Estoque de produtos), além de insumos e receitas.

- Lista com **paginação de 15** (grade e lista), como as fichas no Precificar.
- **Fichas do Precificar**, contadas em **unidades** (rendimento da ficha); custo do lote = custo por unidade da ficha no momento da produção. Todas aparecem; sem item no estoque = "Sem estoque" com "Iniciar produção" (o item é criado na primeira produção).
- Situações (`situacaoFicha`): zerada = Sem estoque; com saldo e sem limites = Mínimo não definido; senão Crítico/Atenção/Adequado como nos insumos. Mínimo e posição padrão em "Configurar" (`salvarCadastroOp` com `fichaId`).
- **Produção** (`producaoOp`, movimento `producao`): quantidade em un., ou g/kg convertidos pelo peso de 1 un. (peso total ÷ rendimento); lote vazio = automático `PAAMMDD-HHMM`; validade, localização, responsáveis, observação. **Baixa automática** (movimento `consumo_producao`, com observação) dos ingredientes e embalagens **da própria ficha** que estão no Estoque de insumos: quantidade da ficha ÷ (1 − perda do insumo) × unidades ÷ rendimento, por FIFO, **até o saldo** (o que falta é só avisado). As **receitas vinculadas** (massa/recheio usados na ficha) saem do Estoque de preparações, em unidades (em gramas: gramas ÷ peso total × rendimento; sem peso total, só aviso); sem estoque, aparecem como "faltaram". Modal "Produção registrada!" separa o que saiu de cada estoque, o que faltou e os insumos fora do estoque.
- "Ver receita"/"Ver ficha" abre a ficha técnica em **modal sobre o estoque** (rota interceptada `preparacoes/@modal/(...)modulo-precificacao/receitas/ficha/[id]`, igual em `produtos/`, com o `ModalRota` e o `ConteudoFicha` das Receitas).
- Consumir (uso, perda, vencimento, ajuste) e Transferir usam os modais de `_comum` (`ModalBaixa` com `titulo`/`tipos`). O consumo pela produção entra no mínimo automático dos insumos.

## Posições do estoque (`modulo-estoque/posicoes/`)

- Lista as posições (`posicoes_estoque`) com os itens **com saldo** dos três estoques (`carregarPosicoes`: insumos, preparações e produtos, cada um com o `cadastro` e os lotes). Um item está numa posição quando tem lote com saldo nela; "sem posição" = lote com `posicao_id` nulo.
- Banner com busca, ordem, **Relatório** (planilha Excel por posição, `relatorio.ts`, exceljs carregado só ao clicar) e Novo; selos de posições, itens em estoque, organizados e sem posição. Aviso "Itens sem posição" abre um modal com abas Insumos | Produtos | Preparações e "Organizar" (o `ModalTransferir` já com a origem "Sem posição").
- Card: nome, nº de itens, editar/excluir, valor guardado e barra da composição por estoque (cores `--serie-1..3` na ordem fixa Insumos, Produtos, Preparações, com legenda e texto). "Ver itens" lista o que há na posição, com "Mover".
- Renomear (nome único por negócio) e excluir (`renomearPosicaoOp`, `excluirPosicaoOp`): excluir **não apaga itens**, os lotes e a posição padrão ficam sem posição (FK `set null`).
- **Organizar sem trocar de tela:** o "Ver detalhes" dos três estoques (`ModalDetalhes` com `onOrganizar`) mostra o bloco "Estoque sem posição" quando há lote sem posição; "Organizar" abre o `ModalTransferir` com `origemInicial={null}`.

## Transferências do estoque (`modulo-estoque/transferencias/`)

- Histórico dos movimentos `transferencia` dos três estoques (`carregarTransferencias`, últimos 1000), agrupando as linhas do mesmo item, momento, origem e destino (uma transferência que pegou vários lotes vira uma só, com quantidade e valor somados). Responsáveis pelos nomes de `funcionarios`.
- Banner com filtros de tipo, origem e destino (incluindo "Sem posição"), busca, ordem e Novo; selos com total, posições e data da última. Lista paginada de 20 com origem → destino, quantidade, valor e data (horário de Brasília).
- "Nova transferência" (modal): escolhe o tipo (Insumo, Produto, Preparação, com a contagem de itens com saldo), busca o item e segue para o `ModalTransferir`. Item com saldo sem posição mostra o aviso e o botão "Organizar" (origem "Sem posição"), **em modal**, sem ir para outra tela; fechar o `ModalTransferir` volta à escolha.

## Controle de estoque (`modulo-estoque/controle-estoque/`; `/modulo-estoque/relatorio` redireciona)

- Abas Insumos | Produtos | Preparações (um estoque por vez, para não somar o consumo duas vezes) e período 30 dias, 90 dias ou 12 meses, calculados no navegador (`calcularControle` em `tipos.ts`, puro). `carregarControle` traz os itens com cadastro nos três estoques e as saídas dos últimos 12 meses somadas por dia e tipo.
- **Consumo** = saídas `uso`, `perda`, `vencimento` e `consumo_producao` (ajuste de saída e transferência não contam). Nos insumos: **CMV** = ingredientes, **Não-CMV** = embalagens (categoria de sistema); preparações e produtos mostram o custo das saídas. Giro = consumo do período levado a 12 meses ÷ valor atual; cobertura = valor ÷ consumo por dia; saúde = itens acima do ponto de pedido ÷ itens com limites.
- Blocos: Atenção necessária (itens Crítico/Atenção, lotes vencidos e vencendo em 7 dias; "Ver itens" abre um **modal**), Dados gerais, Saúde (anel), Insights (custo zerado, parados no período, mais valioso, mais consumido) e **Curva ABC** pelo valor consumido (A enquanto o acumulado antes do item é menor que 80%, B até 95%, C o resto; tons de `primary`, sempre com a letra). "Baixar relatório" abre um modal (abaixo).

- **Relatórios** (modal `modal-relatorio.tsx`): tipo, estoque (Todos ou um; Indicadores só um por vez), período (quando o tipo pede) e formato **PDF** (`pdf.ts`, jspdf A4 paisagem, cartões de resumo + tabelas + observações + rodapé com o negócio) ou **Excel** (`excel.ts`, aba Resumo + uma aba por seção, números com formato). Os dois desenham o mesmo `Relatorio` montado por `montarRelatorio` (`relatorios.ts`, puro): Estado atual, Inventário do período, Movimentações, Ajustes, Lista de compras, Indicadores e Curva ABC. Bibliotecas só carregam ao clicar.
  - Movimentos do período vêm pela action `movimentosDoPeriodo(inicio)` (de `inicio` até hoje, máx. 20 mil). **Inventário**: saldo final = saldo atual − movimentos depois do fim; saldo inicial = final − entradas + saídas do período (transferência não conta).
  - Lista de compras: itens Crítico/Atenção; comprar = ponto de pedido (ou mínimo) − saldo; custo = custo médio dos lotes ou `custoReferencia` (insumo: custo ÷ volume; ficha: custo da última produção).

## Lista de compras (`modulo-estoque/lista-de-compras/`)

- **Sugestão calculada na hora** (`montarLista` em `tipos.ts`, puro): insumos do estoque em Crítico/Atenção; falta = ponto de pedido (ou mínimo) − saldo; compra em **embalagens do cadastro do insumo** (⌈falta ÷ volume⌉, estimado = embalagens × preço do Precificar; "2 × 1 kg"). Zerado sem limites sugere 1 embalagem e avisa.
- Tabela `lista_compras_itens` guarda **só as escolhas** (uma lista em andamento por negócio): por insumo (índice único parcial) `comprado`, `embalagens` ajustadas, `removido` (vai para "Fora da lista"), `incluido` (adicionado sem precisar); ou item **avulso** (`nome` + `detalhe`, fora do estoque). Operações em `operacoes.ts` (testáveis), actions em `actions.ts`.
- Tela: abas Comprar | Para produzir (preparações e produtos abaixo do mínimo, com link para produzir), progresso, grupos por categoria (corredores), caixa grande de marcar, − / + de embalagens com "sugerido: N", barra fixa no celular com Concluir. Marcar/ajustar/tirar mudam na tela na hora (sem `refresh()`, para não piscar no mercado; desfaz se der erro); dados novos do servidor substituem o estado local.
- **Concluir compras** (`concluirComprasOp`): para cada insumo marcado, confirma embalagens, preço pago e validade; registra uma entrada `compra` (lote novo, custo = preço ÷ volume, posição padrão do item ou a escolhida, responsáveis); insumo sem cadastro no estoque ganha o cadastro; opção de **atualizar o preço no Precificar**; os concluídos e os avulsos marcados saem da lista. Sem transação (Neon HTTP): o que falhar continua na lista e é avisado.
- Compartilhar: WhatsApp (texto por categoria), copiar, PDF/Excel (`arquivo.ts` monta um `Relatorio` desenhado pelos `pdf.ts`/`excel.ts` do Controle de estoque). "Recomeçar" apaga as escolhas.
- Pendente: lançar a compra no Financeiro (conta e categoria).

## Etiquetas (`modulo-estoque/etiquetas/`)

- Etiquetas de validade para **impressora térmica pelo driver**: o sistema gera um **PDF no tamanho exato do papel** (jsPDF, só ao imprimir), abre numa aba e pede a impressão (`autoPrint`). A aba é aberta no clique, antes da espera, para o bloqueador de janelas não barrar; sem ela, o PDF é baixado. Cada página do PDF = uma linha da bobina (colunas lado a lado com o vão). Não há programa de impressão direta: a aba Configurações explica como criar o papel no driver.
- **Desenho único** em `desenho.ts` (puro, em mm): lista de operações (texto, linha, QR) usada igual pela prévia (`previa.tsx`, SVG) e pelo PDF (`pdf-etiquetas.ts`). Texto medido pelas métricas da Helvetica (as do jsPDF). Nome em negrito até 2 linhas, validade com data grande, responsável no rodapé, QR à direita quando cabe. Sobrando espaço, a letra cresce; faltando, os opcionais saem na ordem instrução, lote/quantidade, conservação, manipulação (a tela avisa o que não coube). TAG de estoque = só o nome da posição, grande e centralizado, sem quebrar palavra.
- Tabelas: `etiquetas_produtos` (ficha do Precificar importada, com o nome acompanhando a ficha, ou produto avulso; conservação mais comum; prazo em **horas** por conservação; instrução) e `etiquetas_emitidas` (histórico com os dados como saíram; produto excluído vira `null`). Papel em `negocios.etiquetas_config` (jsonb `ConfigEtiquetas`; `configCompleta` junta com o padrão 60 × 40). Regras e datas (horário de Brasília) em `src/lib/etiquetas.ts`.
- Abas: **Nova etiqueta** (produto cadastrado, avulsa ou TAG; conservação, manipulado em com "Agora", responsável = usuário + funcionários, validade pelo padrão do produto, por prazo ou por data; cópias; fila no navegador com prévia e "Ver prévia da impressão"), **Produtos** (importar fichas, novo, editar prazos, excluir; "Imprimir" já seleciona o produto; selo com os sem prazo), **Histórico** (filtro de situação, reimprimir sem gravar de novo) e **Configurações** (12 tamanhos + outro, colunas 1–4, vão, campos impressos; nome, validade e responsável sempre saem).
- Imprimir grava as etiquetas de validade em `etiquetas_emitidas` (TAG não) e usa os ids no **QR de rastreio**: `/modulo-estoque/etiquetas/e/[id]` (exige login, filtra pelo negócio) mostra os dados e se está válida, vence hoje ou vencida.
- Pendente: imprimir direto da produção (Estoque de preparações/produtos).

## Fotos (Cloudflare R2)

- `src/lib/r2.ts` (server-only, `aws4fetch`): variáveis `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` e `R2_PUBLIC_URL` (endereço público do bucket, r2.dev ou domínio). Sem elas, `r2Configurado()` é falso e o campo de foto aparece como "Foto indisponível".
- O navegador reduz a foto (`reduzirFoto` em `src/lib/imagem.ts`: lado maior 1200 px, WebP ou JPEG) e envia pela **Server Action** (limite `serverActions.bodySizeLimit` 2 MB em `next.config.ts`); o servidor confere o formato pelos bytes (`tipoDaImagem`), o tamanho (1,5 MB) e o dono, e grava no R2. Por passar pelo servidor, o bucket **não precisa de CORS**.
- Caminho: `negocios/<negócio>/<cadastro>/<id>/<uuid>.webp` (novo a cada envio, cache longo). No banco fica só o caminho (ex.: `fichas.foto`); a tela recebe o endereço público (`urlPublica`). Trocar, remover ou excluir o cadastro apaga o arquivo antigo (`apagarObjeto`; falha só vai para o log).
- Peça de tela: `CampoFoto` (`src/components/campo-foto.tsx`): sem foto, clique escolhe o arquivo (câmera no celular); com foto, menu Trocar/Remover (remover pede confirmação). Imagens com `<img>` simples (eslint-disable com o motivo).
- Validação e gravação comuns em `receberFoto(dados, pasta)` (r2.ts), usada pelas fichas e pelo perfil.
- **Foto do usuário** (Perfil, cartão Dados pessoais): fica em `usuarios.imagem` (o `image` do Better Auth), como caminho do R2 (`usuarios/<id>/<uuid>.webp`) ou endereço completo (foto da conta Google). `fotoDoUsuario` resolve os dois; `apagarFotoDoUsuario` só apaga o que está no R2. Aparece no banner do Perfil e no menu do usuário do cabeçalho (`MenuUsuarioApp`, no lugar das iniciais; sem foto, as iniciais). A sessão é lida do banco a cada página, então a troca aparece na hora. O SuperAdmin tem o mesmo campo em `/admin/perfil` (clicar no avatar das Informações pessoais; `salvarFotoAdmin`/`removerFotoAdmin`) e a foto aparece no `MenuUsuario` do painel.
- Teste local sem chaves: subir o `next dev` com variáveis R2 falsas e `R2_PUBLIC_URL` apontando para um servidor local com uma imagem (o envio falha com aviso, a exibição funciona).

## Ficha de produção (`modulo-producao/ficha-tecnica/`)

- A ficha técnica **sem custos**, para a equipe: abas Produtos | Massas | Recheios, **paginação de 15**, busca, situação (completa = tem ingredientes e modo de preparo; foto e peso total são pendências leves) e cards com foto. Dados em `dados.ts` (`carregarFichasProducao`, a partir de `listarFichas`/`carregarContexto` das Receitas); insumo da categoria de sistema vira "Embalagens"; tempo = gravado ou mão de obra + equipamentos.
- "Ficha de produção" abre um modal com foto (`CampoFoto`), pendências, "Editar ficha técnica", **quantas receitas produzir** (multiplica rendimento e quantidades), **incluir as receitas usadas** (massas/recheios vinculados, recursivo, no fator que a produção pede; uma receita usada por várias aparece uma vez, somada; `montarFichasDaFolha`) e **2 ou 1 por folha A4**. Marcar várias na lista imprime juntas.
- Folhas em `folha.tsx` (mm, A4 210 × 297, margem 10 mm): a mesma marcação serve à prévia (reduzida com `zoom` pela largura; medida por ref de função, porque o modal monta depois) e à impressão (`imprimirElemento` de `src/lib/imprimir.ts` com `CSS_IMPRESSAO`, `@page` sem margem). Com 2 por folha, cada ficha tem 131 mm com linha de corte; a que não cabe (medida no navegador) vai para a folha inteira (`montarFolhas`). Rodapé com negócio, data e página. Com foto, a folha tem duas colunas: título e ingredientes à esquerda, **foto grande** (proporção 15:16, até 78 mm de largura na meia folha, a coluna inteira na folha inteira) e modo de preparo à direita; sem foto, título em cima e as duas colunas embaixo.
- `imprimirElemento` é a mesma impressão por iframe da Tabela nutricional, agora esperando as imagens.

## Acesso (login, cadastro, teste grátis)

- **Better Auth** (`src/lib/auth.ts`, cliente em `src/lib/auth-client.ts`, rota `/api/auth/[...all]`), com Drizzle (`transaction: false`, o Neon HTTP não tem transações). Tabelas em português: `usuarios`, `sessoes`, `contas_acesso`, `verificacoes` (chaves JS no padrão do Better Auth). Segredo `BETTER_AUTH_SECRET` no `.env.local` e na Vercel.
- **Cadastro** (`/cadastro`): país (bandeiras SVG, `country-flag-icons`), nome, telefone com DDI, e-mail + confirmação, CPF (só Brasil, dígitos verificados), senha + confirmação, código de indicação (só guardado), aceite dos Termos e da Privacidade. Regras em `src/lib/cadastro.ts`, validadas também no servidor (gancho `/sign-up/email`). `/update-user` não altera telefone/CPF/país: isso é feito pelo Perfil.
- **Usuário novo** ganha um negócio com teste de 7 dias (`databaseHooks.user.create.after`), menos o SuperAdmin (não tem negócio e não aparece na lista de clientes nem nos indicadores). Negócio: `usuario_id` (único), `plano`, `teste_ate`, `pago_ate`, `isento`. Situação em `acessoDo()`: isento, pago, teste ou vencido.
- **Vencido:** as páginas e ações que usam `obterNegocioAtualId()` redirecionam para `/assinatura`; `BloqueioVencido` faz o mesmo no navegador. `/assinatura` e `/perfil` continuam abertos.
- **Proxy** (`src/proxy.ts`): checagem rápida pelo cookie; a verificação de verdade é no servidor. **`obterSessao()` chama `await connection()`** antes de ler a sessão (senão a leitura roda no pré-carregamento parcial e volta vazia).
- **Perfil** (`/perfil`): foto (ver Fotos), dados pessoais, nome do negócio, senha. Troca de senha pelo **cliente** (`authClient.changePassword`), porque pela Server Action o cookie da sessão renovada não chegava ao navegador; criar senha (conta só Google) é Server Action.
- **Google:** botões só aparecem com `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` configurados. Redirecionamento autorizado: `<site>/api/auth/callback/google`.
- **Planos:** fonte única em `src/config/planos.ts` (Gestão Básico R$ 32,32, Gestão Completa R$ 49,99; itens provisórios, acesso de cada plano ainda a definir).
- **Assinatura (pagamento manual, por enquanto):** o cliente escolhe o plano, copia a chave Pix, paga no banco e envia o comprovante pelo botão do WhatsApp (mensagem pronta com plano e e-mail); o SuperAdmin confere e registra o pagamento. Chave, tipo, recebedor e WhatsApp vêm da tabela `configuracoes` (linha `sistema`, `src/lib/configuracoes.ts`). Peça em `assinatura/pagamento-pix.tsx`.
- **Bloqueado:** `negocios.bloqueado` vale acima de tudo em `acessoDo()` (situação `bloqueado`); `semAcesso()` = vencido ou bloqueado, e manda para `/assinatura` (só com o botão de falar no WhatsApp).
- O negócio de demonstração (`00000000-0000-4000-8000-000000000001`, dados do dono) está com `isento = true`. A conta de SuperAdmin não usa a área do cliente: para ligar esse negócio, usar outra conta (outro e-mail) do dono.

## SuperAdmin (`src/app/(admin)/admin/`)

- Quem é: e-mails em `SUPERADMIN_EMAILS` (vírgula; `.env.local` e Vercel; fora do código porque o repositório é público), lidos por `ehSuperAdmin` (`src/lib/papeis.ts`).
- **Isolado da área do cliente:** login próprio em `/admin/entrar` (sem cadastro, sem Google; conta de cliente que tenta entrar é deslogada com aviso), o proxy manda `/admin/*` sem cookie para lá, e não há links entre painel e sistema. A conta de SuperAdmin é **só admin**: o `/entrar` do cliente a recusa (o formulário confere com `contaEhDoPainel()` e encerra a sessão com aviso; pelo Google, o gancho `databaseHooks.session.create.before` recusa a sessão vinda do `/callback`), o `/entrar` não redireciona uma sessão de SuperAdmin, `obterUsuarioAtual()` a manda para `/admin` em qualquer tela do cliente e `destinoSeguro` não aceita `/admin` no login do cliente.
- `exigirSuperAdmin()` (`src/lib/superadmin.ts`) em **toda** página e action do painel: sem sessão vai para `/admin/entrar`, conta de cliente recebe 404.
- Pastas: telas do painel em `admin/(painel)/` (com o layout do menu); `admin/entrar/` fica fora dele; peças compartilhadas (`actions.ts`, `dados.ts`, `indicadores.ts`, `tipos.ts`, `_componentes/`) em `admin/`, importadas por `@/app/(admin)/admin/...`.
- Layout próprio (o menu lateral claro é o mesmo do sistema todo), cabeçalho com o título da página, **sino de avisos** (`avisos-admin.tsx`: cadastros das últimas 48 h, testes que acabam em 3 dias, vencidos nos últimos 7; o "visto" fica no `localStorage`) e **menu do usuário** no canto (conta, Pix e WhatsApp, Sair). Sem indexação. Visão geral com indicadores com variação, barras, área, radial, **clientes por estado** (DDD do telefone, `src/lib/ddd.ts`; fora do Brasil, pelo país) e tabela recente. Cards e gráficos copiam o TailAdmin: `Indicador` (`_componentes/indicador.tsx`, ícone em caixa cinza, variação com seta), barras arredondadas em degradê (valores em cima só por semana), área em degradê com linhas retas, arco em degradê com rodapé cinza.
- **Visão geral** (`/admin`): indicadores (clientes, novos em 7 dias × 7 anteriores, em teste, assinantes, vencidos, recebido no mês × anterior), cadastros por dia (30) ou semana (12), conversão do teste (dos que já terminaram o teste, quantos pagaram; isentos fora), evolução mensal (clientes × assinantes no fim do mês, `--chart-1` × `--chart-2`, validado), cadastros recentes e testes que acabam em 3 dias (link do WhatsApp). Cálculos em `indicadores.ts` (puro), consulta em `dados.ts`.
- **Clientes**: busca, filtro por situação, ordem; menu ⋮ com detalhes, registrar pagamento, estender teste, isentar e bloquear/liberar (bloquear pede confirmação).
- **Pagamento** (`registrarPagamento`): tabela `pagamentos` (plano, valor, meses, data do Pix, `acesso_ate`, origem manual/pix); soma os meses ao vencimento atual se ainda em dia, senão a hoje, sempre no fim do dia de Brasília (`vencimentoApos` em `tipos.ts`, igual na prévia do modal). Excluir pagamento volta o `pago_ate` para o maior `acesso_ate` restante.
- **Pix e WhatsApp** (`/admin/configuracoes`): dados mostrados na Assinatura.
- **Página inicial** (`/admin/landing`): editor dos textos da landing por seção (Topo, Lucro de verdade, Como funciona, Recursos, Planos, Dúvidas, Chamada final, Google e redes), com listas ordenáveis (selos, cards, etiquetas, perguntas), "Textos padrão" por seção, "Restaurar a página toda" e "Ver página".
- **Meu perfil** (`/admin/perfil`, no menu Sistema e no menu do usuário), no estilo do perfil do TailAdmin: informações pessoais (editar em modal: nome, país, telefone, CPF; e-mail não muda), acesso (forma de entrada, sessões ativas), alterar senha (pelo navegador, como no Perfil do cliente) e "Sair de todos os aparelhos" (`authClient.revokeSessions`). Sem excluir conta nem 2FA.
- Pendentes: liberação automática pelo webhook do Mercado Pago, aviso de vencimento, acesso por plano.

## Armadilhas já resolvidas (não repetir)

- `<Button render={<Link />}>`: o `Button` já passa `nativeButton={false}` sozinho quando há `render`; sem isso o Base UI avisa e dá erro de hidratação.
- O menu lateral e o breadcrumb usam `usePathname` e ficam em `<Suspense>` no layout (exigência das rotas dinâmicas com Cache Components). Por isso o `Sidebar` lê `useIsMobile()` direto, e não do provedor (senão dá erro de hidratação no celular).
- Em páginas com `params`, ler o parâmetro **dentro** do `<Suspense>` (passar a promise para o componente async).
- **Estado preservado entre navegações:** com Cache Components o Next esconde a página (`<Activity>`) em vez de desmontar, e o `useState` continua. Formulários de "novo cadastro" devem se limpar num `useLayoutEffect` de limpeza (ver `editor-ficha.tsx`); modais também devem fechar ao esconder. Guia: `node_modules/next/dist/docs/01-app/02-guides/preserving-ui-state.md`.

- **Sair** (cliente e painel) usa `window.location.replace(...)`, não `router.replace`: a página inteira recarrega, senão o estado guardado pelo Next (botão girando) e as telas do usuário anterior continuam na memória.
- Modal dentro de modal: o Base UI não desenha o fundo do modal aninhado; o `DialogOverlay` (`src/components/ui/dialog.tsx`) usa `forceRender` para desfocar e escurecer também o modal de trás.
- Funções de um arquivo `"use client"` não podem ser chamadas no servidor (ex.: `destinoSeguro` fica em `src/lib/destino.ts`).
- **Banco**: PostgreSQL 18 no **Neon**, em **São Paulo** (`aws-sa-east-1`), conectado ao projeto `foodlilly` na Vercel (banco `neondb`). As funções da Vercel também rodam em São Paulo (`vercel.json`, região `gru1`): servidor e banco precisam ficar na mesma região. Até dez/2026 o banco era o `dblillyfood`, nos EUA (`us-east-1`), mantido por um tempo como cópia de segurança. Acesso pela variável `DATABASE_URL` (connection string *pooled*). A integração também cria `DATABASE_URL_UNPOOLED` (conexão direta, útil para migrations).
- **ORM**: **Drizzle** com o driver `@neondatabase/serverless` (modo HTTP, `drizzle-orm/neon-http`)
  - Conexão em `src/db/index.ts` (importa `server-only`, nunca usar em Client Components); tabelas em `src/db/schema.ts`
  - Migrations em `drizzle/` (versionadas no Git): alterar o schema → `npm run db:generate` → revisar o SQL → `npm run db:migrate`
  - `npm run db:studio` abre um navegador visual do banco
  - O modo HTTP não suporta transações interativas (`db.transaction`). Se precisar (ex.: webhook do Pix), usar `db.batch([...])` ou trocar para `drizzle-orm/neon-serverless` (WebSocket)
- **Hospedagem**: Vercel, com deploy automático a cada push na `main`. Funções em `gru1` (São Paulo). Domínio próprio será comprado depois.
- **Repositório**: github.com/lillymenuu/foodlilly

## Pagamentos: Pix via Mercado Pago

Não usar recorrência automática por cartão. O fluxo é:

1. O sistema gera uma cobrança Pix (QR Code + copia e cola) para o período do plano.
2. O cliente paga.
3. O webhook do Mercado Pago confirma o pagamento, e o sistema libera ou renova o acesso até a nova data de vencimento.
4. Perto do vencimento, o sistema gera uma nova cobrança e avisa o cliente.

Validar sempre o webhook consultando o pagamento na API do Mercado Pago antes de liberar o acesso.

## Regras

- Segredos (`DATABASE_URL`, tokens do Mercado Pago etc.) ficam só em `.env.local` (ignorado pelo Git) e nas Environment Variables da Vercel. Nunca commitar segredos.
- O repositório é **público**.
- Rodar `npm run build` e `npm run lint` antes de enviar alterações.
- Vercel Hobby é só para uso não comercial. Migrar para o Pro quando começar a cobrar clientes.

## Pendências do alinhamento

- [ ] Lista final de tecnologias (vinda do dono do projeto)
- [x] Escolha do ORM (Drizzle)
- [ ] Prints das telas de referência (salvar em `referencias/`)
- [ ] Documento de escopo: telas do cliente, painel SuperAdmin, modelo de dados, fluxo do Pix. Aprovar antes de implementar as funcionalidades.
