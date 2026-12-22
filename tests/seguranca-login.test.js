const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');
const auth = require('../src/services/auth');

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

test('login inexistente também confere uma senha (mesmo custo de tempo)', async (t) => {
  const espiao = t.mock.method(auth, 'conferirSenha');
  const r = await s.cliente()('POST', '/api/auth/entrar', { login: 'ninguem', senha: 'qualquer-coisa' });
  assert.strictEqual(r.status, 401);
  assert.strictEqual(espiao.mock.callCount(), 1);
  assert.strictEqual(espiao.mock.calls[0].arguments[1], await auth.hashFalso);
});

test('login de usuário inativo também confere uma senha', async (t) => {
  await criarUsuario({ login: 'inativo', ativo: false });
  const espiao = t.mock.method(auth, 'conferirSenha');
  const r = await s.cliente()('POST', '/api/auth/entrar', { login: 'inativo', senha: SENHA });
  assert.strictEqual(r.status, 401);
  assert.strictEqual(espiao.mock.callCount(), 1);
  assert.notStrictEqual(espiao.mock.calls[0].arguments[1], await auth.hashFalso);
});

test('sair invalida o cookie antigo', async () => {
  await criarUsuario();
  const entrada = await fetch(`${s.base}/api/auth/entrar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Ouvidoria': '1' },
    body: JSON.stringify({ login: 'teste', senha: SENHA }),
  });
  const cookie = entrada.headers.getSetCookie()[0].split(';')[0];
  const com = { 'X-Ouvidoria': '1', Cookie: cookie };
  const c = s.cliente();
  assert.strictEqual((await c('GET', '/api/auth/eu', undefined, com)).status, 200);
  assert.strictEqual((await c('POST', '/api/auth/sair', undefined, com)).status, 204);
  assert.strictEqual((await c('GET', '/api/auth/eu', undefined, com)).status, 401);
  assert.strictEqual((await c('POST', '/api/auth/sair', undefined, { 'X-Ouvidoria': '1' })).status, 204);
});

test('poda falhas vencidas ao registrar nova falha', (t) => {
  t.after(() => auth.zerarTentativas());
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  auth.registrarFalha('a|1');
  t.mock.timers.tick(16 * 60 * 1000);
  auth.registrarFalha('b|1');
  assert.strictEqual(auth.totalFalhas(), 1);
});
