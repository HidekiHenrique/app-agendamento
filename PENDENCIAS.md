# Pendências — revisão de 09/12/2026

Achados de uma revisão geral do código (backend NestJS + frontend React). Ordenados do mais grave ao menos.

- [x] **1. Fuso horário quebra em produção.** O frontend manda datas sem fuso (`${data}T${hora}:00` em `frontend/src/pages/AgendaPage.tsx` e `ClienteAgendamentoPage.tsx`), e o backend interpreta com `new Date(...)` no fuso do servidor (`agendamentos.service.ts`: `criar`, `listarPorDia`, `obterHorariosDisponiveis`; `bloqueios.service.ts`). Em servidor UTC, 14:00 vira 11:00 no navegador e o expediente 08h–18h vira 05h–15h. Correção: fixar `America/Sao_Paulo` no backend ou enviar sempre a data com offset (`-03:00`).
- [x] **2. Cliente agenda em qualquer horário via API.** `POST /agendamentos/cliente` não valida expediente nem intervalo de 30 min — dá pra marcar 3h da manhã ou domingo chamando a API direto.
- [x] **3. Atendimento passa das 18h e não há dias fechados.** O último slot é sempre 17:30, mesmo para serviço de 2h (`obterHorariosDisponiveis`). Não existe regra de dia da semana.
  - *10/12: slots e agendamento do cliente agora terminam até 18h; regra de dia fechado existe em `backend/src/agendamentos/expediente.ts` (`diasFechados`), configurada para domingo e segunda.*
- [x] **4. Corrida no agendamento.** Checagem de conflito e criação não estão numa transação; duas reservas simultâneas no mesmo horário podem passar.
- [x] **5. Reativar agendamento ignora conflito.** `PATCH /agendamentos/:id/status` de `cancelado` → `agendado` não verifica se o horário já foi ocupado.
- [x] **6. Data não validada.** `?data=` vazio/mal formatado em `/agendamentos` e `/agendamentos/horarios-disponiveis` gera Invalid Date e erro 500 em vez de 400.
- [x] **7. `JWT_SECRET` depende de efeito colateral.** Não há `dotenv`/`ConfigModule`; o `.env` só é carregado porque o Prisma Client o lê ao ser importado, antes do `AuthModule` ler `process.env.JWT_SECRET`.
- [ ] **8. Menores:**
  - [x] Sem limite de tentativas (rate limit) nos logins.
  - [x] CORS liberado para qualquer origem (`main.ts`).
  - [x] Preços em `Float` — melhor `Decimal` para dinheiro.
  - [x] `CriarClienteDto.email` sem `@IsEmail`.
  - [x] `backend/.env.example` expõe o ID real do projeto Supabase. *(removido do arquivo em 10/12, mas continua no histórico do git — commit `c366638`)*
  - [x] `backend/README.md` desatualizado (diz que não há autenticação; cita migration `init`, mas a primeira é `add_snapshot_preco_duracao`).
  - [ ] Nenhum teste automatizado.
- [x] **9. Hash de senha vazando na API** *(achado em 10/12)*. Respostas que fazem `include: { cliente: true }` (criar agendamento, agenda do dia, etc.) devolvem o `senhaHash` do cliente, inclusive para a própria cliente no navegador. Correção: usar `select` sem `senhaHash` nesses includes.
- [x] **10. Login com escolha de perfil** *(10/12)*. Agora o login é único; a administradora é identificada pelo e-mail.
- [x] **11. Endurecimento de segurança** *(10/12)*: helmet, tamanho máximo nos campos, senha mínima de 8, token de 7 dias, mesma mensagem para e-mail inexistente e senha errada, token sem papel válido recusado.
- [x] **12. Código em inglês e redundâncias** *(10/12)*. Nomes de funções, variáveis, arquivos, rotas e campos da API em inglês.
- [x] **14. Banco em inglês** *(10/12)*. Supabase recriado com migration única `init`: tabelas/colunas em inglês, preços `DECIMAL(10,2)`, índices e RLS. Backup do banco anterior feito com `pg_dump`.
- [ ] **13. Antes do deploy na Vercel:**
  - [ ] Limpar dados de teste do Supabase (nomes com `[TESTE]`, e-mails `@teste.invalid`).
  - [ ] Adaptar o backend para rodar como função serverless e configurar as variáveis no painel.
  - [x] Mover o Supabase para `sa-east-1` (São Paulo) *(10/12: projeto novo; consultas caíram de ~1,3 s para ~80 ms)*.
  - [ ] Pausar/apagar o projeto Supabase antigo (Oregon, `us-west-2`).
  - [ ] Gerar um `JWT_SECRET` novo só para produção (não reaproveitar o do `.env` local).
  - [ ] Função do backend na Vercel na região `gru1` (São Paulo), junto do banco.
  - [ ] Reavaliar desligar a Data API do Supabase (Project Settings → Data API). Ligada por escolha em 10/12 para manter o Table Editor; protegida por RLS + permissões revogadas. Nunca usar nem expor a chave `service_role`.
  - [ ] O limite de tentativas fica em memória: em serverless cada instância conta separado (proteção parcial).

Prioridade sugerida: itens 1 e 2 antes de publicar o app.
