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

## Hierarquia

**Pelada** (o grupo) → **dia de fut** (uma data) → **partida**.

No banco os nomes são outros: `groups` é a pelada, `peladas` é o dia de fut e `games` é a partida.

## Papéis

Há o **admin do sistema** e, **por pelada**, admin ou jogador (`group_members.role`).

| Ação | Jogador | Admin da pelada | Admin do sistema |
|---|---|---|---|
| Ver a pelada, o placar ao vivo e as estatísticas; votar | ✅ | ✅ | ✅ (todas) |
| Criar dia de fut, presença, times, placar, encerrar | ❌ | ✅ | ✅ |
| Vincular e remover jogadores, promover admin da pelada | ❌ | ✅ | ✅ |
| Tirar o admin de alguém, ou remover um admin | ❌ | ❌ | ✅ |
| Mudar as regras | ❌ | ✅ | ✅ |
| Criar pelada e criar usuário | ❌ | ❌ | ✅ |

Qualquer pessoa pode se cadastrar; a conta nasce sem pelada até um admin vinculá-la. Nome e apelido
não se repetem.

## Como funciona

1. O admin do sistema cria a pelada (e vira admin dela) e vincula os jogadores.
2. O admin cria o dia de fut, marca quem foi e quem é goleiro. Jogador novo é criado ali mesmo, com nome e apelido, e já fica vinculado à pelada. O dia copia
   as regras da pelada, que podem ser ajustadas até a primeira partida.
3. Monta os times: sorteio, tiers (do melhor para o pior) ou na mão. Goleiro fica fora.
4. Joga pelo placar ao vivo: gol, assistência, pênalti defendido, substituição. Quem ganha fica.
5. Encerra o dia, o que abre a votação por 24 horas. O voto é secreto.

Estatísticas têm duas abas: **Minhas** (só os seus números) e **Das peladas** (ranking), com filtro por
pelada, dia de fut e período. Quem já foi goleiro em alguma pelada ganha a troca **Linha / Goleiro**; o ranking
também tem a visão de goleiros (sem sofrer gol, pênaltis pegos, vitórias e aproveitamento).

## Notificações

Push do próprio app (sem e-mail nem WhatsApp), para quem jogou o dia e tocou em **Ativar notificações**:

- **votação aberta**, ao encerrar o dia, com o resumo dos seus números;
- **lembrete**, faltando 2 horas, se ainda não votou no MVP ou no bagre.

No iPhone (iOS 16.4+) só chega com o app adicionado à tela de início. Para ligar em um ambiente:

1. Gere as chaves com `npx web-push generate-vapid-keys` e configure `NEXT_PUBLIC_VAPID_PUBLIC_KEY`,
   `VAPID_PRIVATE_KEY` e `SUPABASE_SECRET_KEY` no servidor (e refaça o deploy).
2. No **SQL Editor** do Supabase, informe o endereço do app para a tarefa agendada (a cada 5 minutos):

```sql
insert into private.config values ('app_url', 'https://seu-app.vercel.app')
on conflict (key) do update set value = excluded.value;
```

Contas: frequência = dias em que jogou ÷ dias de fut desde que entrou na pelada; aproveitamento =
vitórias ÷ partidas na função, linha ou goleiro (o ranking pede no mínimo 5). Cada partida conta na função que o jogador
tinha nela; o resultado do goleiro é o do time que ele defendeu.

Todo mundo é jogador. **Ativo** tem conta (e-mail e senha) e entra no app; **inativo** ainda não tem conta,
mas joga, aparece no ranking e pode ser votado. Só o ativo vota.

Para ativar: o admin abre **Jogadores** (da pelada) ou **Usuários** (admin do sistema), toca em
**Gerar link** no jogador "sem conta" e manda o link pelo WhatsApp. O link vale 7 dias e abre uma só
vez; nele a pessoa escolhe e-mail e senha e já entra. A conta é criada só nesse momento, com o mesmo id
do jogador, então o histórico dela continua. Quem toca em "Logando pela primeira vez?" na tela de
entrada vê as instruções e pode colar o link ali. Enquanto o jogador não tem conta, o admin também
**edita** o nome e o apelido dele e **cancela** o link; jogador novo pode ser criado na tela
Jogadores ou na lista de presença do dia.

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
   e só é usada em `src/lib/supabase/admin.ts`: achar o e-mail no login por nome, conferir se o nome
   está livre, criar usuário (só o admin do sistema) e enviar notificações. As funções do banco que
   ela chama não são executáveis por usuários. `/api/notificacoes` é aberta: não recebe nem devolve
   dados, e cada notificação sai uma única vez.

## Login

Por **nome, apelido ou e-mail**. Nomes e apelidos são únicos, ignorando maiúsculas, acentos e espaços
repetidos. O apelido é um username: letras (com acento) e números, sem espaço nem símbolo.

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

### Primeiro admin do sistema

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
  app/(app)/               área logada: peladas, dias, estatísticas, perfil, usuários
  lib/jornada/             sorteio, rodízio, períodos e leitura das peladas
  lib/supabase/            client do servidor + tipos gerados
  lib/auth/session.ts      getSession / requireUser / requireAdmin
  lib/validation/          schemas Zod
supabase/
  migrations/              schema + RLS + triggers
  tests/database/          testes pgTAP de segurança
e2e/                       testes Playwright (viewport mobile)
```
