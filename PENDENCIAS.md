# Pendências e histórico do projeto

Última atualização: 17/12/2026. Integrado na `main` até o PR #13. App publicado na Vercel; testes da API rodados contra a produção em 11/12, todos passando.

---

## A fazer

### 1. Deploy na Vercel

No ar desde 10/12/2026:
- Site: https://app-agendamento-site.vercel.app (projeto com pasta raiz `frontend`)
- API: https://app-agendamento-theta.vercel.app (projeto com pasta raiz `backend`, região `gru1` confirmada)

- [x] Conta na Vercel e os dois projetos criados.
- [x] Backend adaptado para serverless (`api/index.js` + `src/serverless.ts`, PR #3).
- [x] Variáveis da API no painel: `DATABASE_URL` (porta 6543, `?pgbouncer=true&connection_limit=1`), `DIRECT_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`, `CORS_ORIGINS` (endereço do site).
- [x] Variável do site: `VITE_API_URL` (endereço da API). Nada secreto em variáveis `VITE_`, porque elas vão para o navegador.
- [x] Conferido: API conecta no banco, roda em São Paulo, CORS libera só o site, código não fica exposto como estático.
- [x] Login da administradora com a senha real testado no site.

**Antes de liberar o app para clientes (obrigatório):**

Ordem combinada em 16/12/2026: (1) trocar o `JWT_SECRET`, (2) completar os serviços, (3) plano Pro da Vercel, (4) refazer o atalho no iPhone da admin (detalhes na seção 3).

- [ ] **Trocar o `JWT_SECRET` da produção.** Por enquanto é o mesmo do `.env` local (decisão de 10/12/2026). Quem tem o segredo cria token de admin. Gerar com `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`, editar no painel da API e fazer Redeploy; a troca só desloga todo mundo.
- [x] **Banco zerado em 10/12/2026:** todas as tabelas limpas (dados de teste e 3 contas de clientes criadas pelo site) e IDs reiniciados.
- [x] **Clientes importadas dos contatos do iPhone da admin** (775 com nome e telefone, em 10/12/2026). A agenda tem contatos que não são clientes (contador, consultório etc.); a admin apaga pela tela de clientes.
- [x] **Serviços reais cadastrados** pela admin (17/12/2026). Ela já usa o app de verdade: agendou as clientes do dia 17/12.
- [ ] **Plano da Vercel:** o Hobby (gratuito) é só para uso não comercial; para uso real do salão, o Pro.
- [ ] **Se mudar o endereço do site** (domínio próprio, por exemplo), atualizar `CORS_ORIGINS` na API e `VITE_API_URL` se a API mudar, e fazer Redeploy.
- [ ] **Migrations não rodam no deploy:** ao mudar o banco, aplicar `npx prisma migrate deploy` antes de publicar.
- [ ] **Se o endereço da API mudar**, atualizar também o `connect-src` da CSP em `frontend/vercel.json`; senão o site para de falar com a API.

### 2. Supabase

- [x] **Projeto antigo apagado** (Oregon, `us-west-2`), em 10/12/2026.
- [x] **Backup do banco antigo:** descartado (só tinha dados de teste; a pasta temporária já tinha sido limpa em 11/12/2026).
- [ ] **Reavaliar desligar a Data API** (Project Settings → Data API). Ficou ligada por escolha, para manter o Table Editor funcionando. Está protegida por RLS e pelas permissões revogadas. Nunca usar nem expor a chave `service_role`.
- [ ] **Plano gratuito pausa o projeto após ~1 semana sem uso.** Enquanto o app não estiver em uso diário, pode acontecer de novo (reativar pelo painel).

### 3. Melhorias

- [x] **Ícone para a Tela de Início do iPhone** (11/12/2026). Logo sobre fundo branco em `frontend/public/` (`apple-touch-icon.png` 180×180 e ícones 192/512 para Android), `manifest.webmanifest` com nome "Selma Sanches" e abertura em tela cheia. Gerados do `src/assets/logo.svg` com `rsvg-convert` + `magick`; se o logo mudar, gerar de novo.
  - [x] **Atalho refeito no iPhone da admin** (confirmado em 17/12/2026). Passo a passo: remover o atalho antigo e adicionar de novo (Safari → Compartilhar → Adicionar à Tela de Início). Em tela cheia, o app tem armazenamento separado do Safari: ela precisa fazer login uma vez dentro do atalho.
- [x] **NestJS atualizado para 11.2.12** (11/12/2026), com Express 5, `@nestjs/jwt` 11 e `@nestjs/passport` 11. As 4 vulnerabilidades sumiram (`npm audit --omit=dev`: 0). Os `overrides` do Express 4 foram removidos: o Express 5 já traz `body-parser`, `multer` e `qs` corrigidos.
  - [x] **Em produção desde 11/12/2026** (PR #8): os 14 testes da API passaram contra a API publicada.
  - [ ] **NestJS 12 fica para depois:** só em ESM (`"type": "module"`), e o app é CommonJS. Não traz ganho de segurança para este app.
  - [ ] Restam vulnerabilidades só no `ts-node-dev` (ferramenta de desenvolvimento, não vai para produção).
- [x] **Testes automatizados da API** (11/12/2026): `cd backend && npm test`, 14 testes de ponta a ponta contra o banco do `.env` (dados `[TESTE]` em 2031, apagados no fim). Falta: testes do frontend.
- [ ] **Limite de tentativas em serverless.** O contador fica em memória: na Vercel, cada instância conta separado, então a proteção é parcial. Solução definitiva: guardar o contador num armazenamento compartilhado (ex: Redis/Upstash).
- [ ] **Menos consultas por rota.** Agendar faz ~6 consultas em sequência; algumas podem ser combinadas. Ganho pequeno agora que o banco está em São Paulo.
- [ ] **Token em cookie httpOnly** em vez de `localStorage`: mais protegido contra XSS, mas exige proteção CSRF.
- [x] **Reativar agendamento cancelado pela tela** (11/12/2026): botão "Reativar" na agenda do dia; se o horário foi ocupado enquanto estava cancelado, a mensagem do backend aparece.
- [x] **Nada com a cara padrão do navegador** (11/12/2026): confirmações numa janela do app (`components/Feedback.tsx`, `useFeedback().confirm`), avisos rápidos de sucesso/erro (`notify`) no lugar de `alert()`, validação dos formulários com mensagens do app (`utils/formValidation.ts` + `noValidate`), sem dicas flutuantes (`title`). As roletas de data/hora/lista continuam as do sistema (melhores no iPhone), mas a caixa segue o visual do app.
- [x] **Blocos repetidos das telas unificados** (16/12/2026, PR #11): `PageHeader`, `ListStatus` (carregando e lista vazia), `FormCard` e `useFormSubmit`. Removidos 4 arquivos sem uso. A edição de serviço passou a validar os campos.
- [x] **Horários de outra data ao agendar** (16/12/2026, PR #12): ao trocar de data ou serviço rápido, a resposta atrasada do pedido anterior substituía os horários. Agora é descartada.
- [x] **`SchedulePage.tsx` dividida** (17/12/2026, branch `feat/agenda-visual`) em `DayView`, `DayTimeline`, `WeekView`, `MonthView` e os formulários.
- [ ] **Unificar o seletor em pílulas e as setas de período**, repetidos na Agenda e no Extrato.
- [ ] **Histórico do git:** o ID do projeto Supabase antigo está no commit `c366638` (repositório público). O projeto foi apagado, então o ID não aponta para mais nada; não é preciso reescrever o histórico.

### 4. Funcionalidades novas

- [ ] **Novo visual da agenda** (17/12/2026, branch `feat/agenda-visual`, falta publicar). Dia em linha do tempo proporcional à duração, com o encaixe dentro do bloco que ele sobrepõe; semana em grade com resumo por dia; novo atendimento com cliente, serviço e horário por toque, das 8h às 21h para a admin (clientes seguem até 18h). O mês não mudou. Cores no app todo: agendado rosado, concluído verde, encaixe azul, cancelado cinza. As contas ficam em `frontend/src/utils/timeline.ts`. Não muda o banco.
- [x] **Encaixe de clientes** (17/12/2026, PR #13). Se o horário sobrepõe outro atendimento, a admin vê qual é e confirma em "Encaixar"; vale também ao reativar. Na agenda do dia, o encaixe ganha uma etiqueta. Clientes continuam sem poder sobrepor, e bloqueios valem para todos. Não muda o banco. Os 15 testes passaram num Postgres temporário em Docker, sem tocar no Supabase.
- [x] **Forma de pagamento ao concluir** (pedido em 11/12/2026, implementado em 16/12/2026 no branch `feat/forma-de-pagamento`). "Concluir" abre a janela do app com Pix, cartão de crédito, cartão de débito e dinheiro; a escolha é obrigatória. Na agenda do dia, "Alterar pagamento" corrige depois. O extrato mostra o total por forma; os concluídos antes disso aparecem como "Não informado".
  - [x] Migration `20261216120000_payment_method` aplicada na produção em 16/12/2026.
  - [x] `npm test` contra o Supabase em 16/12/2026: 14 testes passando; contadores de ID realinhados.
  - [x] Publicado em 16/12/2026 (PR #10).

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
| Cadastro público | Fica aberto (decisão de 11/12/2026): clientes criam conta e agendam pelo site |
| Data API do Supabase | Ligada por enquanto, protegida por RLS + permissões revogadas |
| Expediente | 08h–18h, slots de 30 min, fechado domingo e segunda; a admin pode encaixar fora do horário |
