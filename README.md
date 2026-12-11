# Fut Quarta

App (web + PWA) para organizar o futebol dos amigos: peladas, placar ao vivo, votação e estatísticas.

## Stack

- **Next.js 16** (App Router, Server Actions, `proxy.ts`) + **React 19** + **TypeScript** strict
- **Tailwind CSS v4**, mobile-first; instalável no iPhone/Android (manifest + ícones)
- **Supabase**: Postgres + Auth (e-mail/senha) + **RLS em todas as tabelas**
- **Zod** para validação, **pgTAP** (testes de RLS), **Playwright** (E2E mobile)
- Deploy: **Vercel**

## Identidade visual

Toda tela segue o [design system](docs/design-system.md), baseado no pacote em `id-visual/`.
`npm run identidade` regenera logo e ícones a partir do pacote.

## Papéis

O papel é **por grupo** (`group_members.role`), já preparado para vários grupos:

| Ação | Jogador | Admin |
|---|---|---|
| Ver peladas, placar ao vivo e estatísticas | ✅ | ✅ |
| Votar no MVP e no bagre (quem jogou) | ✅ | ✅ |
| Criar pelada, presença, convidados e times | ❌ | ✅ |
| Controlar o placar, corrigir partidas, encerrar o dia | ❌ | ✅ |
| Mudar as regras do fut | ❌ | ✅ |
| Promover/rebaixar admin | ❌ | ✅ (o grupo nunca fica sem admin) |

Todo cadastro novo entra no grupo padrão como **jogador**. O admin também joga.

## Como funciona uma pelada

1. O admin cria o dia, marca quem foi (cadastrados e convidados) e quem é goleiro.
2. Monta os times: sorteio, tiers (do melhor para o pior) ou na mão. Goleiro fica fora.
3. Joga pelo placar ao vivo: gol, assistência, pênalti defendido, substituição. Quem ganha fica.
4. Encerra a pelada, o que abre a votação por 24 horas. O voto é secreto.

Contas das estatísticas: aproveitamento = vitórias ÷ partidas na linha (o ranking pede no mínimo 5);
goleiro não ganha vitória nem derrota; convidado fica fora do ranking geral.

## Segurança (camadas)

1. **Banco (RLS)**: a regra de verdade. Funções auxiliares em schema `private` (fora da API),
   `SECURITY DEFINER` com `search_path` vazio, privilégios por coluna, `anon` sem acesso,
   triggers que impedem forjar `created_by`, trocar o próprio papel ou deixar o grupo sem admin.
2. **Servidor**: toda página/Server Action chama `requireUser()`/`requireAdmin()`;
   `user_id` sempre vem da sessão, nunca do formulário; entrada validada com Zod.
3. **Sessão**: cookies httpOnly via `@supabase/ssr`, renovada no `proxy.ts`, JWT validado com `getClaims()`.
4. **HTTP**: CSP com nonce por requisição, HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer/Permissions-Policy.
5. **Auth**: senha mín. 8 com letras e números, e-mail único, rate limit do Supabase,
   captcha Turnstile opcional (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`).
6. **Segredos**: nada de chaves no código. A *secret key* (`SUPABASE_SECRET_KEY`) fica só no servidor
   e tem um único uso, em `src/lib/supabase/admin.ts`: achar o e-mail no login por nome e conferir
   se o nome está livre. As funções do banco que ela chama não são executáveis por usuários.

## Login

Por **nome ou e-mail**. O nome é único, ignorando maiúsculas, acentos e espaços repetidos.

## Rodando

```bash
cp .env.example .env.local   # preencha URL e publishable key
npm install
npm run dev                  # http://localhost:3100
```

### Banco

```bash
npx supabase link --project-ref <ref>
npx supabase db push --remote          # aplica supabase/migrations
npx supabase test db --remote          # testes de RLS (rodam em transação, com rollback)
```

Local (Docker): `npx supabase start`, `npx supabase db reset`, `npx supabase test db`.
Testes das regras de sorteio e rodízio: `npm test`.

### Primeiro admin

Crie a conta pelo site e rode no **SQL Editor** do Supabase:

```sql
select private.bootstrap_admin('seu@email.com');
```

### Esqueci minha senha (produção)

**Oculto por enquanto:** falta um SMTP em produção, então a tela de login não mostra o link. As
telas e o fluxo continuam no código. Para reativar, faça os passos abaixo e devolva o link para
`/esqueci-senha` no `LoginForm` (`src/app/(auth)/auth-forms.tsx`).

1. Configure um SMTP próprio em **Authentication > Emails > SMTP Settings** (o envio padrão do
   Supabase só entrega para a equipe do projeto).
2. Em **Authentication > Emails > Reset Password**, cole o HTML de `supabase/templates/recovery.html`.
   O link aponta para `/redefinir-senha?token_hash=...`; o token só é consumido quando a nova senha
   é enviada (scanners de e-mail não queimam o link).
3. Opcional: em **Password changed** (notificações), cole `supabase/templates/password_changed.html`.

## Fluxo de Git e CI

- `main` = produção (Vercel). `develop` = integração. Features em `feature/*` saindo da `develop`.
- GitHub Actions (`.github/workflows/ci.yml`) roda em PRs e pushes para `main`/`develop`:
  lint, tipos, testes de unidade, build, pgTAP e E2E contra um Supabase local no runner (sem segredos).

## Estrutura

```
src/
  proxy.ts                 CSP + renovação de sessão + redirecionamento
  app/(auth)/              login, cadastro, actions de auth
  app/(app)/               área logada: peladas, estatísticas, perfil, jogadores
  lib/jornada/             sorteio, rodízio, períodos e leitura das peladas
  lib/supabase/            client do servidor + tipos gerados
  lib/auth/session.ts      getSession / requireUser / requireAdmin
  lib/validation/          schemas Zod
supabase/
  migrations/              schema + RLS + triggers
  tests/database/          testes pgTAP de segurança
e2e/                       testes Playwright (viewport mobile)
```
