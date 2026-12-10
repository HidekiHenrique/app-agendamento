# Pendências e histórico do projeto

Última atualização: 10/12/2026. Branch de trabalho: `refactor/seguranca-e-remapeamento` (renomeado de `refactor/seguranca-e-ingles`; o PR #1 foi fechado pelo GitHub na renomeação e falta abrir um novo).

---

## A fazer

### 1. Antes do deploy na Vercel (obrigatório)

- [x] **Conta na Vercel criada** (10/12/2026).

- [x] **Backend adaptado para serverless** (branch `feat/vercel-serverless`): `api/index.js` + `src/serverless.ts`, app reaproveitado entre requisições. Testado localmente simulando a função.
- [x] **Função do backend na região `gru1` (São Paulo)**, no `backend/vercel.json`. Conferir no painel depois do primeiro deploy (Settings → Functions).
- [ ] **Criar os dois projetos na Vercel** a partir do repositório: API com pasta raiz `backend`, site com pasta raiz `frontend`.
- [ ] **Variáveis de ambiente no painel da Vercel** (nunca subir o `.env`):
  - `DATABASE_URL`: Transaction pooler (porta 6543) com `?pgbouncer=true&connection_limit=1`
  - `DIRECT_URL`: Session pooler (porta 5432)
  - `JWT_SECRET`: **gerar um novo só para produção** (`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`)
  - `ADMIN_EMAIL` e `ADMIN_PASSWORD_HASH`
  - `CORS_ORIGINS`: endereço final do frontend na Vercel
- [ ] **Frontend:** `VITE_API_URL` apontando para a API em produção. Nada secreto em variáveis `VITE_`, porque elas vão para o navegador.
- [ ] **Limpar os dados de teste do Supabase:** nomes com `[TESTE]` e e-mails `@teste.invalid`. Depois, cadastrar os serviços reais pelo painel da admin.
- [ ] **Testar o login da administradora com a senha real.** Ainda não foi testado; os testes usaram um token gerado com o `JWT_SECRET`.

### 2. Supabase

- [x] **Projeto antigo apagado** (Oregon, `us-west-2`), em 10/12/2026.
- [ ] **Backup do banco antigo:** agora é a única cópia daquele banco. Está em `/tmp/claude-1000/s/462287738302/scratchpad/backup-supabase-2026-12-10.sql`, uma pasta temporária que some ao reiniciar o computador. Só tem dados de teste; mover para um lugar seguro só se quiser guardar.
- [ ] **Reavaliar desligar a Data API** (Project Settings → Data API). Ficou ligada por escolha, para manter o Table Editor funcionando. Está protegida por RLS e pelas permissões revogadas. Nunca usar nem expor a chave `service_role`.
- [ ] **Plano gratuito pausa o projeto após ~1 semana sem uso.** Enquanto o app não estiver em uso diário, pode acontecer de novo (reativar pelo painel).

### 3. Melhorias

- [ ] **Testes automatizados.** Hoje não há nenhum; tudo foi testado manualmente contra a API.
- [ ] **Limite de tentativas em serverless.** O contador fica em memória: na Vercel, cada instância conta separado, então a proteção é parcial. Solução definitiva: guardar o contador num armazenamento compartilhado (ex: Redis/Upstash).
- [ ] **Menos consultas por rota.** Agendar faz ~6 consultas em sequência; algumas podem ser combinadas. Ganho pequeno agora que o banco está em São Paulo.
- [ ] **Token em cookie httpOnly** em vez de `localStorage`: mais protegido contra XSS, mas exige proteção CSRF.
- [ ] **Reativar agendamento cancelado pela tela.** O backend permite (e checa conflito), mas a agenda da administradora não tem o botão.
- [ ] **Histórico do git:** o ID do projeto Supabase antigo está no commit `c366638` (repositório público). O projeto foi apagado, então o ID não aponta para mais nada; não é preciso reescrever o histórico.

---

## Feito em 10/12/2026

### Correções da revisão de 09/12

- [x] **Fuso horário.** O horário do salão é fixo em -03:00 no backend (`src/common/local-time.ts`) e na exibição do frontend. Antes, em servidor UTC, 14:00 virava 11:00.
- [x] **Cliente agendava em qualquer horário pela API.** Agora valida expediente (08h–18h), slots de 30 min e dias fechados.
- [x] **Atendimento passava das 18h e não havia dias fechados.** O atendimento precisa terminar até 18h; o salão fecha domingo e segunda (`src/appointments/business-hours.ts`).
- [x] **Duas reservas simultâneas no mesmo horário passavam.** Checagem e criação numa transação com advisory lock do Postgres. Testado: 8 pedidos simultâneos, 1 gravado.
- [x] **Reativar agendamento cancelado ignorava conflito.**
- [x] **Data inválida dava erro 500** em vez de 400.
- [x] **`JWT_SECRET` dependia do Prisma carregar o `.env`.** Agora `src/config/env.ts` carrega e valida; a API não sobe se faltar variável.
- [x] **CORS liberado para qualquer site.** Restrito a `CORS_ORIGINS`.
- [x] **E-mail de cliente sem validação.**
- [x] **`.env.example` com o ID real do Supabase.**
- [x] **README desatualizado.** Reescrito com rotas, variáveis e segurança.

### Segurança

- [x] **Hash da senha vazava nas respostas da API**, inclusive para a própria cliente no navegador.
- [x] **Login único.** A tela não pede mais "cliente ou admin"; a administradora é identificada pelo e-mail do `.env`, que também fica bloqueado no cadastro de clientes.
- [x] **Limite de tentativas:** 5 por minuto em login e cadastro; 120 por minuto no geral.
- [x] **Mesma mensagem e tempo de resposta** para e-mail inexistente e senha errada.
- [x] **Tamanho máximo em todos os campos de texto**; senha mínima de 8 caracteres; token de 7 dias.
- [x] **Cabeçalhos HTTP de segurança** (`helmet`).
- [x] **Token sem papel válido é recusado** (antes, token sem papel virava admin).
- [x] **SQL injection:** verificado, sem risco (tudo passa pelo Prisma com parâmetros).
- [x] **Rotas sem login:** verificado; só login e cadastro são públicas, e uma cliente não acessa dados de outra.
- [x] **Banco:** RLS ativo em todas as tabelas e permissões dos papéis públicos do Supabase (`anon`, `authenticated`) revogadas, inclusive para tabelas futuras.

### Código e banco em inglês

- [x] **Código:** funções, variáveis, arquivos, pastas, rotas e campos da API em inglês. Comentários e textos de tela continuam em português.
  - Serviço → `Treatment`, Cliente → `Client`, Agendamento → `Appointment`, Bloqueio → `TimeBlock`, master → `admin`.
- [x] **Banco:** tabelas e colunas com os mesmos nomes do código. Migrations recomeçadas em `20261210000000_init` (banco de teste zerado, backup feito antes).
- [x] **Preços em `DECIMAL(10,2)`** em vez de `Float`; no máximo 2 casas decimais.
- [x] **Índices** em `Appointment(startsAt)`, `Appointment(clientId)` e `TimeBlock(startsAt, endsAt)`.

### Redundâncias removidas e bugs encontrados no caminho

- [x] Criação de agendamento (admin e cliente) unificada; funções de horário (`overlaps`, `addMinutes`) num lugar só.
- [x] Login e cadastro de cliente compartilham a criação da sessão.
- [x] Busca e listagem de clientes unificadas. **Bug corrigido:** o indicador "possui login" sumia na busca.
- [x] Frontend: formatação de data, hora e preço, mensagens de erro, sessão, layout das abas e estilos de login/cadastro centralizados.
- [x] **Bug corrigido:** a mensagem "E-mail ou senha inválidos" nunca aparecia (a página recarregava em qualquer 401).
- [x] **Bug corrigido:** preços apareciam como "R$ 150.00"; agora "R$ 150,00".
- [x] **Bug corrigido:** reservas simultâneas davam erro 500 por timeout; agora fila maior e mensagem clara.
- [x] Busca de clientes espera a pessoa parar de digitar.

### Infraestrutura

- [x] **Supabase movido para São Paulo** (`sa-east-1`), num projeto novo. Telas passaram de 1,5–3 s para menos de 0,2 s.
- [x] **Docker para testes locais:** `docker compose up -d --build` na raiz (front em http://localhost:5173, API em http://localhost:3000, banco do `backend/.env`). O container não aplica migrations sozinho.

---

## Decisões tomadas

| Tema | Decisão |
|---|---|
| Nomes | Código e banco em inglês; comentários e textos de tela em pt-BR |
| Credenciais da admin | Ficam em variáveis de ambiente (`.env` local, painel da Vercel em produção) |
| Banco para testes | Sempre o Supabase, sem banco local; limpar os dados de teste antes do deploy |
| Dados de teste | Prefixo `[TESTE]` no nome e e-mails `@teste.invalid` |
| Data API do Supabase | Ligada por enquanto, protegida por RLS + permissões revogadas |
| Expediente | 08h–18h, slots de 30 min, fechado domingo e segunda; a admin pode encaixar fora do horário |
