# Agenda Backend (NestJS + Prisma + Supabase)

API do app de agendamento do Espaço Selma Sanches. Dois perfis:

- **admin** — a profissional: gerencia agenda, serviços, clientes e bloqueios.
- **client** — a cliente: agenda e cancela os próprios horários.

O login é único (`POST /auth/login`): o backend identifica a administradora
pelo e-mail configurado no `.env`; os demais e-mails são procurados entre as
clientes.

## Configuração

Copie `.env.example` para `.env` e preencha:

| Variável | O que é |
|---|---|
| `DATABASE_URL` | Connection string do Supabase **pooled** (porta 6543, `?pgbouncer=true`) |
| `DIRECT_URL` | Connection string **direta** (porta 5432), usada pelas migrations |
| `JWT_SECRET` | Segredo dos tokens, mínimo 32 caracteres aleatórios |
| `ADMIN_EMAIL` | E-mail de login da administradora |
| `ADMIN_PASSWORD_HASH` | Hash bcrypt da senha da administradora |
| `CORS_ORIGINS` | Endereço(s) do frontend, separados por vírgula |
| `PORT` | Porta da API (padrão 3000) |

Para gerar o hash da senha:

```bash
node -e "console.log(require('bcrypt').hashSync('SUA_SENHA', 10))"
```

A API se recusa a subir se faltar alguma variável obrigatória.

## Rodar

```bash
npm install
npx prisma migrate deploy   # aplica migrations pendentes no banco
npm run start:dev           # desenvolvimento (recarrega sozinho)
```

Ou, da raiz do repositório, com Docker (front em http://localhost:5173,
API em http://localhost:3000, usando o banco do `backend/.env`):

```bash
docker compose up -d --build
```

## Testes

```bash
npm test
```

Compila o projeto e roda `test/api.test.js`: sobe a API numa porta livre e
faz requisições de verdade (login, permissões, validação, agendamento,
conflitos, histórico, extrato, reservas simultâneas). Usa o banco do `.env`;
tudo que cria tem `[TESTE]` no nome ou e-mail `@teste.invalid`, fica em 2031 e
é apagado no fim. Leva uns 15 segundos.

## Deploy na Vercel

Na Vercel a API roda como função serverless, não como servidor ligado:

- `api/index.js` é a função; repassa tudo para `dist/serverless.js`, que
  monta o Nest na primeira requisição e o reaproveita nas seguintes.
- `vercel.json` gera o Prisma Client, compila, manda todas as rotas para a
  função e a coloca em `gru1` (São Paulo), a mesma região do banco.
- `public/` só tem um `robots.txt`: existe para a Vercel não servir o código
  como arquivo estático.

No projeto da Vercel, a pasta raiz é `backend`. As variáveis vão no painel
(o `.env` nunca sobe). Em produção, a `DATABASE_URL` leva também
`connection_limit=1`. Migrations não rodam no deploy: aplique com
`npx prisma migrate deploy` antes de publicar uma mudança no banco.

## Banco de dados

Tabelas e colunas têm os mesmos nomes do código (`Client`, `Treatment`,
`Appointment`, `TimeBlock`; `startsAt`, `durationMin`...). Em SQL escrito à
mão, use aspas: `SELECT * FROM "Appointment" WHERE "startsAt" > now()`.

- Valores em dinheiro são `DECIMAL(10,2)`; a API os devolve como texto
  (`"price": "150.5"`) para não perder precisão.
- RLS está ativo em todas as tabelas, sem políticas: a API REST automática do
  Supabase não acessa nada. O backend conecta como `postgres` e não é afetado.
- O histórico de migrations foi recomeçado em 10/12/2026 (`20261210000000_init`).

## Rotas

Todas exigem `Authorization: Bearer <token>`, exceto as de `/auth`.

| Método | Rota | Perfil | O que faz |
|---|---|---|---|
| POST | `/auth/login` | público | Login único `{ email, password }` |
| POST | `/auth/signup` | público | Autocadastro de cliente `{ name, email, password, phone? }` |
| GET | `/treatments` | todos | Serviços ativos |
| POST | `/treatments` | admin | Cria `{ name, durationMin, price }` |
| PATCH | `/treatments/:id` | admin | Edita (parcial) |
| DELETE | `/treatments/:id` | admin | Desativa (soft delete) |
| GET | `/clients?search=Maria` | admin | Lista/busca clientes |
| POST | `/clients` | admin | Cadastra `{ name, phone?, email?, notes? }` |
| PATCH | `/clients/:id` | admin | Edita `{ name?, phone?, email?, notes? }`; `null` ou `""` apaga o campo (e-mail não pode ficar vazio se a cliente tem login) |
| PATCH | `/clients/:id/credentials` | admin | Define login `{ email, password }` |
| GET | `/appointments/available-slots?treatmentId=1&date=2026-12-11` | todos | Horários livres |
| GET | `/appointments?date=2026-12-11` | admin | Agenda do dia |
| GET | `/appointments?from=2026-12-06&to=2026-12-12` | admin | Agenda de um período (semana/mês, até 42 dias) |
| GET | `/appointments/history?from=&to=&status=&clientId=&page=` | admin | Histórico paginado (30 por página), mais recente primeiro; filtros opcionais |
| GET | `/appointments/summary?from=2026-12-01&to=2026-12-31` | admin | Extrato: total, por serviço, por forma de pagamento e por dia, só dos concluídos, pelo valor cobrado (até 366 dias) |
| POST | `/appointments` | admin | Agenda `{ clientId, treatmentId, startsAt, notes?, allowOverlap? }`. Se sobrepõe outro atendimento, responde 409 (`code: "APPOINTMENT_OVERLAP"`); com `allowOverlap: true`, encaixa |
| PATCH | `/appointments/:id/status` | admin | `{ status: "scheduled" \| "completed" \| "canceled", paymentMethod? }`; ao concluir, `paymentMethod` é obrigatória: `"debit_card" \| "credit_card" \| "pix" \| "cash"`. Concluir de novo corrige a forma. Reativar aceita `allowOverlap`, como no agendamento |
| GET | `/appointments/me` | client | Meus agendamentos |
| POST | `/appointments/me` | client | Agenda `{ treatmentId, startsAt, notes? }` |
| PATCH | `/appointments/me/:id/cancel` | client | Cancela um agendamento futuro |
| GET | `/time-blocks?date=2026-12-11` | admin | Bloqueios do dia |
| POST | `/time-blocks` | admin | Bloqueia `{ startsAt, endsAt, reason? }` |
| DELETE | `/time-blocks/:id` | admin | Remove bloqueio |

Datas/horas sem fuso (ex: `2026-12-11T14:00:00`) são interpretadas no
horário de Brasília. As regras de expediente (08h–18h, slots de 30 min,
fechado domingo e segunda) ficam em `src/appointments/business-hours.ts`.

Telefones são aceitos em qualquer formato com DDD (`(11) 98765-4321`,
`+55 11 98765-4321`) e guardados só com dígitos, sem o 55 (`11987654321`).
A regra fica em `src/common/phone.ts`; o frontend usa a mesma em
`src/utils/phone.ts` para formatar e montar o link do WhatsApp.

## Segurança

- Senhas com bcrypt; o hash nunca sai nas respostas da API.
- Login e cadastro limitados a 5 tentativas por minuto por IP; demais rotas a 120.
- Mesma mensagem de erro para e-mail inexistente e senha errada.
- Validação de todos os campos (tamanho máximo, formato) e rejeição de campos extras.
- Reservas serializadas com advisory lock do Postgres: dois agendamentos no
  mesmo horário nunca passam juntos.
- `helmet` (cabeçalhos HTTP de segurança) e CORS restrito ao frontend.
- RLS ativo no Supabase e permissões dos papéis públicos (`anon`, `authenticated`)
  revogadas, inclusive para tabelas futuras (migration `revoke_public_roles`).

## Estrutura

```
api/index.js        -> função da Vercel (aponta para dist/serverless.js)
src/
  app.factory.ts    -> monta o app (helmet, CORS, validação)
  main.ts           -> servidor local/Docker (app.listen)
  serverless.ts     -> entrada na Vercel (app reaproveitado entre requisições)
  config/env.ts     -> carrega e valida o .env
  common/           -> fuso horário, e-mail, telefone, campos públicos do cliente
  prisma/           -> conexão com o banco
  auth/             -> login, cadastro, JWT, papéis (admin/client)
  clients/          -> clientes
  treatments/       -> serviços (procedimentos, duração, preço)
  appointments/     -> agenda, horários livres, regras de expediente
  time-blocks/      -> bloqueios de horário da profissional
prisma/
  schema.prisma     -> definição das tabelas
test/
  api.test.js       -> testes de ponta a ponta da API (npm test)
```
