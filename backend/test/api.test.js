// Testes da API de ponta a ponta: sobe a aplicação compilada (dist/) numa
// porta livre e faz requisições HTTP de verdade contra o banco do .env.
//
//   npm test   (compila antes)
//
// O banco é o do Supabase, com dados reais: tudo que o teste cria tem
// "[TESTE]" no nome ou e-mail @teste.invalid e é apagado no fim (e também no
// começo, caso uma execução anterior tenha sido interrompida). Os
// agendamentos ficam em 2031, longe da agenda real.
//
// Os testes rodam em sequência e um depende do anterior (mesmo app, mesmos
// dados). O limite de login/cadastro é de 5 por minuto por IP: não acrescente
// chamadas a /auth sem ajustar o teste do limite.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { JwtService } = require('@nestjs/jwt');
const { createApp } = require('../dist/app.factory');
const { PrismaService } = require('../dist/prisma/prisma.service');
const { env } = require('../dist/config/env');

const PREFIX = '[TESTE]';
const EMAIL_DOMAIN = '@teste.invalid';
const DAY = '2031-03-04'; // terça-feira
const SUNDAY = '2031-03-02';
const run = Date.now();

let app;
let prisma;
let baseUrl;
let adminToken;
const ctx = {}; // dados criados ao longo dos testes

async function cleanup() {
  const testClients = { OR: [{ name: { startsWith: PREFIX } }, { email: { endsWith: EMAIL_DOMAIN } }] };
  const testTreatments = { name: { startsWith: PREFIX } };
  await prisma.appointment.deleteMany({ where: { OR: [{ client: testClients }, { treatment: testTreatments }] } });
  await prisma.timeBlock.deleteMany({ where: { reason: { startsWith: PREFIX } } });
  await prisma.treatment.deleteMany({ where: testTreatments });
  await prisma.client.deleteMany({ where: testClients });
}

/** Faz uma requisição e devolve { status, body, headers }. */
async function call(method, path, { token, body, headers = {} } = {}) {
  const res = await fetch(baseUrl + path, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let parsed = text;
  try {
    parsed = JSON.parse(text);
  } catch {}
  return { status: res.status, body: parsed, headers: res.headers };
}

const admin = (method, path, body) => call(method, path, { token: adminToken, body });
const asClient = (method, path, body) => call(method, path, { token: ctx.clientToken, body });

before(async () => {
  app = await createApp();
  app.useLogger(false);
  await app.listen(0, '127.0.0.1');
  baseUrl = `http://127.0.0.1:${app.getHttpServer().address().port}`;
  prisma = app.get(PrismaService);
  await cleanup();
  // Token da administradora assinado com o JWT_SECRET (não precisa da senha real).
  adminToken = await app
    .get(JwtService, { strict: false })
    .signAsync({ sub: 'admin', role: 'admin', email: env.ADMIN_EMAIL });
});

after(async () => {
  if (prisma) await cleanup();
  if (app) await app.close();
});

// ---------------------------------------------------------------- segurança

test('rotas protegidas recusam pedido sem token ou com token inválido', async () => {
  assert.equal((await call('GET', '/treatments')).status, 401);
  assert.equal((await call('GET', '/treatments', { token: 'abc.def.ghi' })).status, 401);

  // Token assinado corretamente, mas sem papel: não pode virar admin.
  const noRole = await app.get(JwtService, { strict: false }).signAsync({ sub: 'x', email: 'x@teste.invalid' });
  assert.equal((await call('GET', '/clients', { token: noRole })).status, 401);
});

test('cabeçalhos de segurança e CORS só para o site', async () => {
  const allowed = env.CORS_ORIGINS[0];
  const ok = await call('OPTIONS', '/auth/login', {
    headers: { Origin: allowed, 'Access-Control-Request-Method': 'POST' },
  });
  assert.equal(ok.headers.get('access-control-allow-origin'), allowed);
  assert.equal(ok.headers.get('x-content-type-options'), 'nosniff');

  const evil = await call('OPTIONS', '/auth/login', {
    headers: { Origin: 'https://site-malicioso.invalid', 'Access-Control-Request-Method': 'POST' },
  });
  assert.equal(evil.headers.get('access-control-allow-origin'), null);
});

// ------------------------------------------------- login, cadastro e limite

test('cadastro, login e limite de 5 tentativas por minuto', async () => {
  ctx.clientEmail = `cliente-${run}${EMAIL_DOMAIN}`;
  const password = 'senha-de-teste-123';

  // Cadastro
  const signup = await call('POST', '/auth/signup', {
    body: { name: `${PREFIX} Cliente ${run}`, email: ctx.clientEmail, password, phone: '(11) 98765-4321' },
  });
  assert.equal(signup.status, 201, JSON.stringify(signup.body));
  assert.equal(signup.body.user.role, 'client');
  assert.ok(signup.body.accessToken);
  assert.equal(JSON.stringify(signup.body).includes('passwordHash'), false);
  ctx.clientId = signup.body.user.id;

  // E-mail repetido
  const dup = await call('POST', '/auth/signup', {
    body: { name: `${PREFIX} Outra`, email: ctx.clientEmail.toUpperCase(), password },
  });
  assert.equal(dup.status, 409);

  // 1 e 2. senha errada e e-mail inexistente: mesma resposta
  const wrong = await call('POST', '/auth/login', { body: { email: ctx.clientEmail, password: 'errada-123' } });
  const missing = await call('POST', '/auth/login', {
    body: { email: `nao-existe-${run}${EMAIL_DOMAIN}`, password: 'errada-123' },
  });
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong.body, missing.body);

  // 3 a 5. login certo (o limite é contado por rota: cadastro não entra)
  for (let i = 3; i <= 5; i++) {
    const login = await call('POST', '/auth/login', { body: { email: ctx.clientEmail, password } });
    assert.equal(login.status, 200, `tentativa ${i}`);
    ctx.clientToken = login.body.accessToken;
  }

  // 6. passou do limite
  const limited = await call('POST', '/auth/login', { body: { email: ctx.clientEmail, password } });
  assert.equal(limited.status, 429);
});

test('cliente não acessa rotas da administradora, e vice-versa', async () => {
  assert.equal((await asClient('GET', '/clients')).status, 403);
  assert.equal((await asClient('GET', `/appointments?date=${DAY}`)).status, 403);
  assert.equal((await asClient('POST', '/treatments', { name: 'x', durationMin: 30, price: 10 })).status, 403);
  assert.equal((await asClient('GET', '/treatments')).status, 200);
  assert.equal((await admin('GET', '/appointments/me')).status, 403);
});

// --------------------------------------------------------------- validação

test('pedidos inválidos dão 400, nunca 500', async () => {
  // Sem corpo (no Express 5 o body chega undefined)
  assert.equal((await call('POST', '/treatments', { token: adminToken })).status, 400);
  assert.equal((await call('POST', '/time-blocks', { token: adminToken })).status, 400);
  // Campo a mais
  assert.equal((await admin('POST', '/treatments', { name: 'x', durationMin: 30, price: 10, hack: 1 })).status, 400);
  // Preço com 3 casas
  assert.equal((await admin('POST', '/treatments', { name: 'x', durationMin: 30, price: 10.123 })).status, 400);
  // Datas inválidas
  assert.equal((await admin('GET', '/appointments?date=2031-02-31')).status, 400);
  assert.equal((await admin('GET', '/appointments')).status, 400);
  assert.equal((await admin('GET', '/appointments?from=2031-01-01&to=2031-06-01')).status, 400);
  assert.equal((await admin('GET', '/appointments/history?page=0')).status, 400);
  assert.equal((await admin('GET', '/appointments/history?status=xyz')).status, 400);
  assert.equal((await admin('PATCH', '/appointments/abc/status', { status: 'completed' })).status, 400);
  assert.equal((await admin('GET', '/appointments/available-slots?treatmentId=abc&date=2031-03-04')).status, 400);
  // JSON quebrado
  const broken = await fetch(`${baseUrl}/treatments`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
    body: '{"name": ',
  });
  assert.equal(broken.status, 400);
});

// ------------------------------------------------------ serviços e clientes

test('administradora cadastra e edita serviço', async () => {
  const created = await admin('POST', '/treatments', { name: `${PREFIX} Massagem ${run}`, durationMin: 60, price: 150.5 });
  assert.equal(created.status, 201);
  assert.equal(created.body.price, '150.5');
  ctx.treatmentId = created.body.id;

  const updated = await admin('PATCH', `/treatments/${ctx.treatmentId}`, { price: 160 });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.durationMin, 60);

  const list = await asClient('GET', '/treatments');
  assert.ok(list.body.some((t) => t.id === ctx.treatmentId));
});

test('administradora cadastra, busca e edita cliente', async () => {
  const created = await admin('POST', '/clients', { name: `${PREFIX} Segunda ${run}`, phone: '11987654321' });
  assert.equal(created.status, 201);
  ctx.otherClientId = created.body.id;

  const search = await admin('GET', `/clients?search=${encodeURIComponent(`${PREFIX} Cliente ${run}`)}`);
  assert.equal(search.status, 200);
  const found = search.body.find((c) => c.id === ctx.clientId);
  assert.equal(found.hasLogin, true);
  assert.equal('passwordHash' in found, false);

  // Quem tem login não pode ficar sem e-mail
  assert.equal((await admin('PATCH', `/clients/${ctx.clientId}`, { email: '' })).status, 400);
  // E-mail de outra cliente
  assert.equal((await admin('PATCH', `/clients/${ctx.otherClientId}`, { email: ctx.clientEmail })).status, 409);

  const edited = await admin('PATCH', `/clients/${ctx.otherClientId}`, { notes: 'observação de teste' });
  assert.equal(edited.status, 200);
  assert.equal(edited.body.notes, 'observação de teste');

  const creds = await admin('PATCH', `/clients/${ctx.otherClientId}/credentials`, {
    email: `segunda-${run}${EMAIL_DOMAIN}`,
    password: 'outra-senha-123',
  });
  assert.equal(creds.status, 200);
});

// ------------------------------------------------------------- agendamento

test('agendar: conflito, expediente, dias fechados e bloqueios', async () => {
  const at = (hhmm, day = DAY) => `${day}T${hhmm}:00`;

  const byAdmin = await admin('POST', '/appointments', {
    clientId: ctx.clientId,
    treatmentId: ctx.treatmentId,
    startsAt: at('10:00'),
  });
  assert.equal(byAdmin.status, 201, JSON.stringify(byAdmin.body));
  assert.equal(byAdmin.body.chargedPrice, '160');
  assert.equal(byAdmin.body.startsAt, '2031-03-04T13:00:00.000Z'); // 10:00 em -03:00
  ctx.adminAppointmentId = byAdmin.body.id;

  // Mesmo horário e sobreposição parcial (atendimento de 60 min)
  assert.equal((await admin('POST', '/appointments', { clientId: ctx.otherClientId, treatmentId: ctx.treatmentId, startsAt: at('10:00') })).status, 409);
  assert.equal((await asClient('POST', '/appointments/me', { treatmentId: ctx.treatmentId, startsAt: at('10:30') })).status, 400);

  // Encostado no fim do anterior: pode
  const own = await asClient('POST', '/appointments/me', { treatmentId: ctx.treatmentId, startsAt: at('11:00') });
  assert.equal(own.status, 201, JSON.stringify(own.body));
  ctx.ownAppointmentId = own.body.id;

  // Regras do expediente (só para a cliente)
  assert.equal((await asClient('POST', '/appointments/me', { treatmentId: ctx.treatmentId, startsAt: at('10:00', SUNDAY) })).status, 400);
  assert.equal((await asClient('POST', '/appointments/me', { treatmentId: ctx.treatmentId, startsAt: at('08:15') })).status, 400);
  assert.equal((await asClient('POST', '/appointments/me', { treatmentId: ctx.treatmentId, startsAt: at('17:30') })).status, 400);
  assert.equal((await asClient('POST', '/appointments/me', { treatmentId: ctx.treatmentId, startsAt: '2020-01-07T10:00:00' })).status, 400);

  // Bloqueio da agenda
  const block = await admin('POST', '/time-blocks', { startsAt: at('14:00'), endsAt: at('15:00'), reason: `${PREFIX} bloqueio` });
  assert.equal(block.status, 201);
  ctx.blockId = block.body.id;
  assert.equal((await admin('POST', '/time-blocks', { startsAt: at('15:00'), endsAt: at('14:00') })).status, 400);
  assert.equal((await asClient('POST', '/appointments/me', { treatmentId: ctx.treatmentId, startsAt: at('14:00') })).status, 400);

  const blocks = await admin('GET', `/time-blocks?date=${DAY}`);
  assert.ok(blocks.body.some((b) => b.id === ctx.blockId));
});

test('horários livres descontam agendamentos e bloqueios', async () => {
  const res = await asClient('GET', `/appointments/available-slots?treatmentId=${ctx.treatmentId}&date=${DAY}`);
  assert.equal(res.status, 200);
  const { slots } = res.body;
  assert.equal(slots[0], '08:00');
  assert.equal(slots.at(-1), '17:00'); // termina às 18:00
  for (const busy of ['09:30', '10:00', '10:30', '11:00', '11:30', '13:30', '14:00', '14:30']) {
    assert.equal(slots.includes(busy), false, `${busy} deveria estar ocupado`);
  }
  for (const free of ['09:00', '12:00', '13:00', '15:00']) {
    assert.ok(slots.includes(free), `${free} deveria estar livre`);
  }

  const sunday = await asClient('GET', `/appointments/available-slots?treatmentId=${ctx.treatmentId}&date=${SUNDAY}`);
  assert.deepEqual(sunday.body.slots, []);
});

test('cliente só vê e cancela os próprios agendamentos', async () => {
  const other = await admin('POST', '/appointments', {
    clientId: ctx.otherClientId,
    treatmentId: ctx.treatmentId,
    startsAt: `${DAY}T15:00:00`,
  });
  assert.equal(other.status, 201);
  ctx.otherAppointmentId = other.body.id;

  const mine = await asClient('GET', '/appointments/me');
  assert.equal(mine.status, 200);
  const ids = mine.body.map((a) => a.id).sort();
  assert.deepEqual(ids, [ctx.adminAppointmentId, ctx.ownAppointmentId].sort());

  assert.equal((await asClient('PATCH', `/appointments/me/${ctx.otherAppointmentId}/cancel`)).status, 403);
  const canceled = await asClient('PATCH', `/appointments/me/${ctx.ownAppointmentId}/cancel`);
  assert.equal(canceled.status, 200);
  assert.equal(canceled.body.status, 'canceled');
  assert.equal((await asClient('PATCH', `/appointments/me/${ctx.ownAppointmentId}/cancel`)).status, 400);
});

test('reativar agendamento cancelado checa conflito', async () => {
  // O horário das 11:00 (cancelado) é ocupado por outra cliente
  const taken = await admin('POST', '/appointments', {
    clientId: ctx.otherClientId,
    treatmentId: ctx.treatmentId,
    startsAt: `${DAY}T11:00:00`,
  });
  assert.equal(taken.status, 201);

  assert.equal((await admin('PATCH', `/appointments/${ctx.ownAppointmentId}/status`, { status: 'scheduled' })).status, 409);
  assert.equal((await admin('PATCH', '/appointments/999999999/status', { status: 'completed', paymentMethod: 'pix' })).status, 404);

  // Liberado o horário, a reativação passa (botão "Reativar" da agenda)
  assert.equal((await admin('PATCH', `/appointments/${taken.body.id}/status`, { status: 'canceled' })).status, 200);
  const reactivated = await admin('PATCH', `/appointments/${ctx.ownAppointmentId}/status`, { status: 'scheduled' });
  assert.equal(reactivated.status, 200);
  assert.equal(reactivated.body.status, 'scheduled');
});

test('encaixe: só a administradora, e só confirmando', async () => {
  const body = { treatmentId: ctx.treatmentId, startsAt: `${DAY}T10:30:00` };
  const other = { ...body, clientId: ctx.otherClientId };

  // Sem confirmar: 409 com os atendimentos sobrepostos (10:00 e 11:00)
  const asked = await admin('POST', '/appointments', other);
  assert.equal(asked.status, 409);
  assert.equal(asked.body.code, 'APPOINTMENT_OVERLAP');
  assert.match(asked.body.message, /10:00 às 11:00.*11:00 às 12:00/);

  // A cliente não encaixa nem vê de quem é o horário
  assert.equal((await asClient('POST', '/appointments/me', { ...body, allowOverlap: true })).status, 400);
  const refused = await asClient('POST', '/appointments/me', body);
  assert.equal(refused.status, 400);
  assert.equal(refused.body.message.includes(PREFIX), false);

  // Confirmando: passa; bloqueio da agenda continua valendo
  const fitted = await admin('POST', '/appointments', { ...other, allowOverlap: true });
  assert.equal(fitted.status, 201, JSON.stringify(fitted.body));
  assert.equal((await admin('POST', '/appointments', { ...other, startsAt: `${DAY}T14:00:00`, allowOverlap: true })).status, 400);

  // Reativar também pergunta antes de sobrepor
  const path = `/appointments/${fitted.body.id}/status`;
  assert.equal((await admin('PATCH', path, { status: 'canceled' })).status, 200);
  assert.equal((await admin('PATCH', path, { status: 'scheduled' })).status, 409);
  assert.equal((await admin('PATCH', path, { status: 'scheduled', allowOverlap: true })).status, 200);

  // Não interfere nos testes seguintes
  await prisma.appointment.delete({ where: { id: fitted.body.id } });
});

test('agenda, histórico e extrato da administradora', async () => {
  const statusPath = `/appointments/${ctx.adminAppointmentId}/status`;

  // Concluir exige uma forma de pagamento válida
  assert.equal((await admin('PATCH', statusPath, { status: 'completed' })).status, 400);
  assert.equal((await admin('PATCH', statusPath, { status: 'completed', paymentMethod: 'cheque' })).status, 400);

  const done = await admin('PATCH', statusPath, { status: 'completed', paymentMethod: 'cash' });
  assert.equal(done.status, 200);
  assert.equal(done.body.paymentMethod, 'cash');

  // Voltar para agendado apaga a forma; concluir de novo corrige
  const reopened = await admin('PATCH', statusPath, { status: 'scheduled' });
  assert.equal(reopened.body.paymentMethod, null);
  assert.equal((await admin('PATCH', statusPath, { status: 'completed', paymentMethod: 'cash' })).status, 200);
  const corrected = await admin('PATCH', statusPath, { status: 'completed', paymentMethod: 'pix' });
  assert.equal(corrected.status, 200);
  assert.equal(corrected.body.paymentMethod, 'pix');

  const day = await admin('GET', `/appointments?date=${DAY}`);
  assert.equal(day.status, 200);
  assert.equal(day.body.length, 4);
  assert.equal(JSON.stringify(day.body).includes('passwordHash'), false);

  const week = await admin('GET', `/appointments?from=2031-03-02&to=2031-03-08`);
  assert.equal(week.body.length, 4);

  const history = await admin('GET', `/appointments/history?clientId=${ctx.clientId}&from=${DAY}&to=${DAY}`);
  assert.equal(history.status, 200);
  assert.equal(history.body.total, 2);
  assert.equal(history.body.page, 1);

  const canceled = await admin('GET', `/appointments/history?clientId=${ctx.otherClientId}&status=canceled`);
  assert.equal(canceled.body.total, 1);

  const summary = await admin('GET', `/appointments/summary?from=${DAY}&to=${DAY}`);
  assert.equal(summary.status, 200);
  assert.equal(summary.body.count, 1);
  assert.equal(summary.body.total, '160.00');
  assert.deepEqual(summary.body.byPaymentMethod, [{ paymentMethod: 'pix', count: 1, total: '160.00' }]);
  assert.deepEqual(summary.body.byDay, [{ date: DAY, count: 1, total: '160.00' }]);
});

test('reservas simultâneas no mesmo horário: só uma passa', async () => {
  const attempts = await Promise.all(
    Array.from({ length: 8 }, () =>
      admin('POST', '/appointments', { clientId: ctx.otherClientId, treatmentId: ctx.treatmentId, startsAt: `${DAY}T16:00:00` }),
    ),
  );
  const statuses = attempts.map((a) => a.status).sort();
  assert.deepEqual(statuses, [201, 409, 409, 409, 409, 409, 409, 409]);
});

test('serviço desativado some da lista e não aceita agendamento', async () => {
  assert.equal((await admin('DELETE', `/treatments/${ctx.treatmentId}`)).status, 200);
  const list = await asClient('GET', '/treatments');
  assert.equal(list.body.some((t) => t.id === ctx.treatmentId), false);
  assert.equal((await asClient('POST', '/appointments/me', { treatmentId: ctx.treatmentId, startsAt: `${DAY}T09:00:00` })).status, 404);

  assert.equal((await admin('DELETE', `/time-blocks/${ctx.blockId}`)).status, 200);
  assert.equal((await admin('DELETE', `/time-blocks/${ctx.blockId}`)).status, 404);
});
