# Discord Awards 2026 — Fase 1: análise e planejamento

Status: **aprovado**. Fases 2 a 6 implementadas; ver o README. Ainda não validado em um Supabase real.

**Mudança posterior:** o login com Discord e a Edge Function descritos abaixo foram trocados por nome + código pessoal (votantes) e e-mail + senha (admin).

## 1. O que existe hoje

- Repositório `eqx_awards` (GitHub `FluxusTech0/eqx_awards`) com um commit inicial e apenas o `README.md`. É um projeto do zero.
- Node 24 e npm 11 instalados.
- Skill analisada: `SKILL.md` (react-expert 1.1.0) e as 7 referências.

## 2. A skill

### 2.1 Regras obrigatórias e como serão aplicadas

| Regra da skill | Aplicação no projeto |
|---|---|
| TypeScript `strict` | `strict: true`; tipos do banco gerados a partir do Supabase |
| `tsc --noEmit` limpo | Roda ao fim de cada fase, junto com os testes |
| Error boundaries | Um para a aplicação, um para o admin e um para a cerimônia |
| Suspense e `lazy()` | Admin e cerimônia carregados sob demanda |
| `key` estável, nunca índice | IDs do banco |
| Não mutar estado, limpar effects | Vale principalmente para timers, áudio (Howler) e canais de comunicação |
| Sem funções criadas dentro do JSX | Handlers nomeados; itens de lista recebem `id` e `onSelect` |
| Memoizar só quando há ganho | Sem `memo` preventivo |
| HTML semântico e ARIA | Cards de voto como grupo de rádio; respeito a `prefers-reduced-motion` |
| Formulários com `useActionState` | Todos os formulários do admin e da votação |
| TanStack Query para dados do servidor | Toda leitura e escrita no Supabase |
| Testing Library | Vitest para regras da votação, apuração e estados da cerimônia |

### 2.2 Conflitos e limites da skill

1. **A skill não define nomenclatura nem estrutura de pastas.** O seu pedido supõe que sim. A proposta está na seção 5 e precisa da sua aprovação.
2. **Server Components e Server Actions** exigem Next.js. Recomendo Vite + React 19 como SPA: não há servidor próprio e o Supabase cobre o backend. Essa parte da skill não se aplica.
3. **Zustand é o "recomendado"** na skill, mas aqui quase todo estado é do servidor (TanStack Query) ou local. A cerimônia usa `useReducer`. Sem Zustand por enquanto.
4. **Error boundary ainda é componente de classe.** Será a única exceção aos componentes funcionais, sem biblioteca extra.
5. O hook `useApi` e o `useLocalStorage` dos exemplos não serão copiados: o primeiro duplica o TanStack Query, e o segundo nunca pode decidir nada sobre votos.

## 3. Arquitetura

```
Navegador (Vite + React 19 + TS)
   ├── Supabase Auth (login com Discord)
   ├── PostgreSQL + RLS + funções SQL (RPC)   ← regras de votação ficam aqui
   ├── Storage (um bucket público e um privado)
   └── Edge Function (só se a votação for restrita aos membros do servidor)
Hospedagem: Vercel, com deploy pelo GitHub
```

| Item | Escolha | Motivo |
|---|---|---|
| Estilo | **Tailwind CSS** | Você citou Tailwind ou Bootstrap. Usar os dois gera conflito de estilos, e o Bootstrap tem aparência de dashboard e pouca animação |
| Animação | **Motion** (antigo Framer Motion) | Transições de entrada, envelope, revelação |
| Confetes | `canvas-confetti` | Pequena e evita escrever um motor de partículas |
| Áudio / ícones | Howler.js / Lucide | Já pedidos |
| Rotas | React Router | Citado na skill |

### Identificação
Login com **Discord OAuth**, nativo no Supabase. O `discord_id` é lido da identidade validada pelo Supabase, nunca de dados que o próprio usuário consegue editar.

### Nome da premiação configurável
Em `/admin/configuracoes` você altera **nome do site**, slogan, logotipo, cores e imagem de fundo. O nome aparece no cabeçalho, no título da aba, na página inicial e na cerimônia. Cada edição guarda o próprio nome, então renomear em 2027 não reescreve o Hall da Fama de 2026.

### Cerimônia
Sem Realtime. Uma tela só: `/cerimonia` tem o palco e os botões de quem apresenta, e é essa janela que se compartilha no Discord. A posição do roteiro fica em `sessionStorage`, então recarregar não volta ao começo. O primeiro clique em um botão libera o som no navegador. Exige login de administrador.

Estados: `abertura → categoria → indicados → suspense → revelado`. Um único reducer controla a sequência, o que impede cliques duplicados de tocar dois áudios.

## 4. Modelagem do Supabase

| Tabela | Conteúdo principal | Observação |
|---|---|---|
| `app_settings` | nome do site, slogan, logo, cores, fundo, ID do servidor, edição ativa | Linha única |
| `events` | nome, ano (único), status, datas, permitir troca de voto, regra de empate, textos e mídias padrão da cerimônia | Substitui `event_settings` com colunas tipadas |
| `categories` | edição, nome, descrição, ícone, ordem, ativa, texto, fundo e áudios próprios | Substitui `category_settings`; vazio usa o padrão da edição |
| `participants` | nome, avatar, `discord_id` opcional | Pessoas que podem ser autoras ou indicadas, mesmo sem nunca logar (ex.: "Maior sumido") |
| `profiles` | usuário logado, `discord_id` único, é membro | Quem vota |
| `admins` | `user_id` | Base das permissões |
| `phrases` | tipo (frase ou acontecimento), texto, autor, data, ano, contexto, link, tags, favorita, mídia, status | Independe de edição |
| `media_assets` | bucket, caminho, nome, tipo, tamanho, descrição, edição | Só metadados |
| `nominees` | categoria, pessoa ou frase de origem, nome, descrição, imagem, ordem | **Cópia** do conteúdo: editar a biblioteca não muda o histórico |
| `votes` | votante, categoria, indicado, datas | `UNIQUE (votante, categoria)`; chave composta garante que o indicado é da categoria |
| `category_results` | categoria, vencedor, total, revelado em | Aceita empate; base do Hall da Fama |

### Segurança
- RLS em todas as tabelas.
- Voto **somente** pela função `cast_vote`, que valida login, participação, período (relógio do banco), categoria ativa e indicado.
- Ninguém lê votos de outra pessoa pela API, nem o administrador. A apuração vem agregada por uma função restrita a admins e liberada **após o encerramento**.
- Público só lê um resultado depois de revelado na cerimônia.
- Indicados e categorias ficam travados depois que a votação abre.
- Frase usada como indicada é arquivada, não apagada. Imagem em uso não pode ser excluída.
- Biblioteca no bucket privado (prints podem ser sensíveis); ao indicar, a imagem é copiada para o público.
- Upload proposto: imagens PNG/JPG/WEBP até 5 MB; áudio MP3/OGG até 10 MB.
- `service_role` nunca vai para o frontend.

## 5. Estrutura de pastas

```
src/
  app/            # rotas, providers, guards, error boundaries
  features/
    auth/  settings/  library/  media/  categories/
    voting/  ceremony/  hall-of-fame/  dashboard/
      components/  hooks/  api/  types.ts
  components/ui/  # botões, cards, modal, estados de carregamento e vazio
  lib/            # cliente Supabase, query client, utilidades
  styles/
supabase/
  migrations/     # tabelas, funções, RLS, storage
  functions/      # Edge Function, se aprovada
docs/
```

Nomes: componentes `PascalCase.tsx`, hooks `useNome.ts`, pastas em `kebab-case`, código em inglês, textos da interface e rotas em português.

Rotas: as do pedido, mais `/entrar`, `/admin/participantes`, `/admin/votacao`, `/admin/cerimonia` e `/admin/hall-da-fama`.

## 6. Fases

| Fase | Entrega | Como validar |
|---|---|---|
| 2 Fundação | Projeto, tema, login, tabelas, RLS | Testes das políticas com usuário comum e admin |
| 3 Administração | Biblioteca, mídia, categorias, indicados, configurações | Cadastrar tudo sem tocar em código ou SQL |
| 4 Votação | Formulário, `cast_vote`, encerramento, apuração | Voto duplicado, fora do prazo e leitura indevida são recusados |
| 5 Cerimônia | Abertura, revelação, áudio, confetes, controles | Ensaio com compartilhamento no Discord |
| 6 Histórico | Hall da Fama, manuais, deploy | Edição anterior preservada |

## 7. Pendências

| # | Decisão | Recomendação |
|---|---|---|
| 1 | Quem pode votar? | Só membros do servidor (precisa do ID do servidor e de uma Edge Function). Alternativa mais simples: lista de IDs do Discord autorizados |
| 2 | Trocar o voto antes do encerramento? | Sim |
| 3 | Empate | Admin escolhe: um vencedor ou vencedores empatados |
| 4 | Visitante sem login vê os indicados? | Não |
| 5 | Admin vê parciais durante a votação? | Não |
| 6 | Datas da votação e da cerimônia | **A informar** |
| 7 | Logo, músicas e efeitos (com direito de uso) | Você envia pelo admin; até lá, identidade provisória |

Você precisará criar, na sua conta: o projeto no Supabase, o aplicativo no portal de desenvolvedores do Discord e, no deploy, o projeto na Vercel. Os passos virão na Fase 2.

## 8. Riscos

- **Prazo:** hoje é 19/12/2026. Se a cerimônia for ainda este ano, convém priorizar votação e cerimônia e simplificar o resto do admin.
- **Plano gratuito do Supabase** pausa projetos sem uso por cerca de uma semana e tem limites de armazenamento. Reativar antes do evento e exportar o banco após cada edição.
- **Áudio no compartilhamento do Discord** depende do sistema e do cliente. Testar com um amigo antes do dia.
- **Quem tem acesso ao painel do Supabase** consegue ver os votos direto no banco. O sigilo vale para o site.
- **Testar o RLS** exige o projeto Supabase criado (ou Docker para rodar localmente).
