# Configuração do Supabase, do início ao fim

Registro do que foi feito para ligar o site a um Supabase, e do que repetir se for preciso começar de novo.

Este arquivo não guarda senhas, chaves nem e-mails. Não os acrescente aqui.

## Situação

| Etapa | Situação |
|---|---|
| 1. Organização e projeto | Feita |
| 2. Banco de dados (SQL) | Feita, com "Success" |
| 3. Login | Feita |
| 4. Conta de administrador | Feita |
| 5. Arquivo `.env` | Feita, o site abre configurado |
| 6. Entrar como admin em `/entrar` | Feita |

## 1. Organização e projeto

Em https://supabase.com, criar a conta. Entrar com o GitHub é possível; nesse caso, ative a verificação em duas etapas no GitHub.

**Organização** (Create a new organization):

- Name: `eqx-awards`
- Plan: Free
- Who is this org for: Personal (as perguntas são opcionais)

**Projeto** (Create new project):

| Campo | Valor |
|---|---|
| GitHub (optional) | Não conectar |
| Project name | `eqx-awards` |
| Database password | Gerar uma forte e guardar fora do projeto |
| Region | "Need a specific region?" > South America (São Paulo) |
| Enable Data API | Marcado |
| Grant API access to new tables automatically | Desmarcado |
| Enable RLS on new tables automatically | Desmarcado |

As duas últimas podem ficar desmarcadas porque as próprias migrations liberam os acessos e ligam a segurança (RLS).

## 2. Banco de dados

Copiar as quatro migrations, em ordem, para a área de transferência (PowerShell, na pasta do projeto):

```powershell
Get-Content "supabase\migrations\*.sql" -Raw -Encoding UTF8 | Set-Clipboard
```

No Supabase, abrir o **SQL Editor**, colar e clicar em **Run**. Um aviso de operação destrutiva pode ser confirmado **somente em um projeto novo e vazio**.

| Arquivo | O que cria |
|---|---|
| `0001_schema.sql` | Tabelas |
| `0002_security.sql` | Permissões, funções de voto e de código, pastas de arquivos |
| `0003_phrase_category.sql` | Categoria relacionada nas frases |
| `0004_ceremony_options.sql` | Opções da cerimônia |
| `0005_category_showcase.sql` | Página pública de categorias. Se o banco já existia, rode só este arquivo |
| `0006_nominee_reveal.sql` | Animação e tempo de cada indicado na cerimônia. Se o banco já existia, rode só este arquivo |
| `0007_hall_results.sql` | Gráfico de votação no Hall da Fama (só categorias reveladas). Se o banco já existia, rode só este arquivo |

Rode uma única vez. Rodar de novo no mesmo projeto dá erro.

## 3. Login

Em **Authentication > Sign In / Providers**:

- **Allow anonymous sign-ins:** ligado (é o que permite entrar com nome e código)
- **Allow new users to sign up:** ligado
- Provedor **Email:** ligado, com **Confirm email** ligado

## 4. Conta de administrador

1. **Authentication > Users > Add user > Create new user**.
2. E-mail e senha forte, diferente da senha do banco, com **Auto Confirm User** marcado.
3. No **SQL Editor**, trocando `SEU_EMAIL`:

```sql
insert into public.admins (user_id, email)
select id, email from auth.users where email = 'SEU_EMAIL';
```

4. Conferir. O seu e-mail deve aparecer:

```sql
select email from public.admins;
```

## 5. Ligar o site

Pegar os valores no botão **Connect** (opção **Framework** > React / Vite). O Supabase chama a chave de `VITE_SUPABASE_PUBLISHABLE_KEY`, mas **este projeto espera o nome `VITE_SUPABASE_ANON_KEY`**.

Criar o arquivo `.env` na raiz do projeto:

```
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_SUA_CHAVE
```

Nunca use a chave `secret` nem a `service_role`. O `.env` está no `.gitignore` e não vai para o GitHub.

Ligar o site e abrir http://localhost:5173/entrar:

```powershell
npm run dev
```

Se o site já estava ligado, pare com `Ctrl+C` e ligue de novo para ele ler o `.env`.

## Falta fazer

1. Criar a edição, os participantes, os códigos e as categorias.
2. Testar um voto em uma janela anônima.
3. Publicar no GitHub Pages, com as mesmas duas variáveis do `.env` (ver o [README](../README.md)).

## Plano gratuito

500 MB de banco, 1 GB de arquivos, 5 GB de tráfego por mês (mais 5 GB em cache) e 2 projetos ativos. O projeto **pausa após 1 semana sem uso** e **não tem backup automático**. Valores consultados em https://supabase.com/pricing em dezembro de 2026.

## Problemas comuns

| O que aparece | O que verificar |
|---|---|
| Aviso de site não configurado | Nomes das linhas do `.env`; reiniciar o `npm run dev` |
| "E-mail ou senha incorretos" | Use a senha do usuário (etapa 4), não a do banco |
| Entra, mas o admin nega o acesso | Rodar o `select` da etapa 4; se vier vazio, repetir o `insert` |
| Ninguém consegue entrar com código | **Allow anonymous sign-ins** (etapa 3) e códigos gerados em Participantes |
