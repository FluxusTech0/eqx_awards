# Discord Awards

Premiação anual de um servidor do Discord: biblioteca de momentos, votação e cerimônia.

**Estado atual:** as seis fases do plano estão implementadas. O site é publicado no GitHub Pages. A galera entra com nome e código; o admin, com e-mail e senha. O Discord é usado só para compartilhar a tela na cerimônia. Plano completo em [docs/FASE-1-planejamento.md](docs/FASE-1-planejamento.md).

## Rodar localmente

Requer Node 24.

```bash
npm install
npm run dev
```

Sem `.env`, o site abre em http://localhost:5173 com os valores padrão e um aviso.

| Comando | O que faz |
|---|---|
| `npm test` | Testes do frontend e das regras de segurança do banco |
| `npm run typecheck` | Verifica os tipos |
| `npm run types` | Regera os tipos do banco após mudar as migrations |
| `npm run build` | Gera a versão de produção |

## Configurar o Supabase

1. Crie um projeto em https://supabase.com.
2. Em **SQL Editor**, execute na ordem os arquivos de `supabase/migrations/` (`0001` a `0008`). Cada arquivo roda uma única vez.
3. Em **Authentication > Sign In / Providers**, ative **Allow anonymous sign-ins** (é o que permite entrar com nome e código). Deixe o provedor **Email** ativo, com **Confirm email** ligado.
4. Copie `.env.example` para `.env` e preencha a URL e a chave pública do projeto. **Nunca use a chave `service_role`.**
5. Reinicie o `npm run dev`.

### Primeiro administrador (uma única vez)

Em **Authentication > Users > Add user**, crie sua conta com e-mail e uma senha forte, marcando **Auto Confirm User**. Depois, no SQL Editor:

```sql
insert into public.admins (user_id, email)
select id, email from auth.users where email = 'SEU_EMAIL';
```

Entre em `/entrar`. O nome da premiação é alterado em **Configurações**.

## Manual do administrador

Ordem sugerida para preparar uma edição:

1. **Configurações:** crie a edição, escolha-a como "Edição ativa" e ajuste nome, cor, logo e textos.
2. **Participantes:** cadastre as pessoas e clique em **Gerar código** para quem vai votar. O código aparece uma única vez: copie e envie no privado. Se alguém perder, gere outro (o anterior deixa de funcionar).
3. **Imagens e músicas:** envie prints, fundos e áudios. "Só admin" fica privado; "Pública" serve para logo e fundos.
4. **Biblioteca de frases:** registre frases e acontecimentos ao longo do ano.
5. **Categorias** e depois **Indicados:** "Indicar da biblioteca" copia a frase ou a pessoa para a categoria.

6. **Votação:** "Abrir votação" trava categorias e indicados. "Encerrar e apurar" não pode ser desfeito. A apuração fica escondida até você pedir para mostrar; em caso de empate, escolha o vencedor ali.

Imagem privada usada em indicado, categoria ou site ganha uma cópia pública. "Substituir" o original não muda essa cópia.

## Manual da cerimônia

Antes: encerre a votação, resolva os empates e envie músicas que você tenha direito de usar (MP3 ou OGG). Escolha-as na edição (Configurações) ou em cada categoria.

1. Abra **Admin > Cerimônia** e clique em **Abrir tela da cerimônia** (no dia, a aba **Cerimônia** do site também mostra o botão **INICIAR CERIMÔNIA**).
2. No Discord, compartilhe essa janela, com o áudio ligado.
3. Comande a noite pelos botões da própria tela: o botão grande mostra sempre o próximo passo.

A opção **Ensaio** vem ligada: mostra tudo, mas não publica resultados. Desmarque na noite do evento. Cuidado: o ensaio mostra os vencedores reais, então não compartilhe a tela nele.

Faça um teste de áudio no Discord com um amigo antes do dia.

## Segurança

- As permissões são aplicadas no banco (RLS). A proteção de rotas no React é só navegação.
- Votos só entram pela função `cast_vote`; ninguém lê o voto de outra pessoa pelo site.
- A apuração só é liberada depois do encerramento, e o resultado só fica público depois de revelado.
- `tests/database/security.test.ts` verifica essas regras em um Postgres embutido (PGlite), com uma imitação dos schemas do Supabase. Falta validar em um projeto real.
- Só vota quem tem um código. O banco guarda apenas o hash dele. Desmarque "Pode votar" para bloquear alguém.
- Outro administrador: crie a conta no painel do Supabase e adicione o e-mail em **Configurações**.

## Exportar Word e PDF

No **Hall da Fama**, cada edição tem os botões **Exportar Word** e **Exportar PDF**, com ganhadores, fotos, frases, indicados e votos, e o nome da premiação no rodapé. Saem apenas os resultados já revelados.

## Demonstração

`npm run demo` abre o site em http://localhost:5180 com dados de exemplo (participantes, votação aberta, cerimônia e Hall da Fama). Usa um banco em memória: o Supabase real não é tocado e nada é salvo. Os logins aparecem no terminal.

## Backup

**Admin > Backup** baixa um `.zip` com os dados em pastas (e, se marcado, as imagens e músicas). Não inclui quem votou em quem, os códigos nem as contas de admin, e mostra vencedores ainda não revelados. Também dá para baixar os mesmos dados em **Excel**, **PDF** ou **Word** (sem os arquivos de mídia), com gráficos de votação, ganhadores, frases e participação de cada edição. Antes de baixar, escolha **uma edição** ou todas. Não há restauração automática: os arquivos são JSON, para consulta e recadastro.

## Publicar no GitHub Pages

O arquivo `.github/workflows/deploy.yml` testa, gera e publica o site a cada `git push` na `master`.

1. No repositório: **Settings > Pages > Source: GitHub Actions**.
2. Em **Settings > Secrets and variables > Actions > Variables**, crie `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` com os valores do `.env`. Use só a chave pública (publishable/anon), nunca a `service_role`.
3. Envie o código. O endereço aparece na aba **Actions**, no fim da publicação.

## Lista de conferência antes do evento

- [ ] Em uma janela anônima, entrar com um nome e código de teste e votar.
- [ ] Confirmar que essa janela não consegue abrir `/admin`.
- [ ] Enviar uma imagem na biblioteca, indicá-la e vê-la na votação.
- [ ] Ensaiar a cerimônia com as músicas reais e compartilhamento no Discord.
- [ ] Desmarcar "Ensaio" na noite do evento.

## Depois do evento e nas próximas edições

- Em **Admin > Hall da Fama**, publique resultados pendentes e arquive a edição.
- Exporte o banco (painel do Supabase) para ter uma cópia. O plano gratuito não faz backup automático e pausa projetos sem uso; reative antes de usar.
- Para o ano seguinte, crie uma nova edição e marque-a como ativa. A biblioteca e o histórico continuam.

## Limitações conhecidas

- Quem distribui os códigos conseguiria votar no lugar de quem ainda não votou.

- A lista de caminhos do bucket público pode ser consultada por quem conhece a API, inclusive imagens de indicados antes da votação.
- Quem tem acesso ao painel do Supabase vê os votos direto no banco.
- Os botões ficam na tela compartilhada: quem assiste também os vê (eles esmaecem com o mouse parado).
