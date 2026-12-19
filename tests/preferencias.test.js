const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

async function logado(login) {
  const c = s.cliente();
  await c('POST', '/api/auth/entrar', { login, senha: SENHA });
  return c;
}

test('tamanho da letra fica gravado para o próximo acesso, só de quem escolheu', async () => {
  await criarUsuario({ login: 'ana' });
  await criarUsuario({ login: 'bia' });
  const ana = await logado('ana');
  assert.strictEqual((await ana('GET', '/api/auth/eu')).corpo.tamanhoLetra, 100);
  assert.strictEqual((await ana('PATCH', '/api/auth/preferencias', { tamanhoLetra: 70 })).status, 200);
  assert.strictEqual((await ana('PATCH', '/api/auth/preferencias', { tamanhoLetra: 130 })).status, 200);
  assert.strictEqual((await (await logado('ana'))('GET', '/api/auth/eu')).corpo.tamanhoLetra, 130);
  assert.strictEqual((await (await logado('bia'))('GET', '/api/auth/eu')).corpo.tamanhoLetra, 100);
});

test('recusa tamanho fora da lista e quem não entrou', async () => {
  await criarUsuario({ login: 'ana' });
  const ana = await logado('ana');
  assert.strictEqual((await ana('PATCH', '/api/auth/preferencias', { tamanhoLetra: 400 })).status, 400);
  assert.strictEqual((await s.cliente()('PATCH', '/api/auth/preferencias', { tamanhoLetra: 130 })).status, 401);
});
