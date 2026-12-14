const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { Op } = require('sequelize');
const { Unidade } = require('../src/models');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(async () => {
  await limpar();
  await Unidade.destroy({ where: { chave: { [Op.like]: 'ficticia%' } } });
});

async function logado(perfil) {
  await criarUsuario({ perfil, login: perfil });
  const c = s.cliente();
  await c('POST', '/api/auth/entrar', { login: perfil, senha: SENHA });
  return c;
}

test('ouvidor lista mas não altera', async () => {
  const c = await logado('ouvidor');
  assert.strictEqual((await c('GET', '/api/unidades')).status, 200);
  assert.strictEqual((await c('POST', '/api/unidades', { nome: 'Fictícia A' })).status, 403);
});

test('não duplica grafia diferente da mesma unidade', async () => {
  const c = await logado('administrador');
  assert.strictEqual((await c('POST', '/api/unidades', { nome: 'PA  ZANAGA' })).status, 409);
});

test('apelido não pode repetir nome de unidade', async () => {
  const c = await logado('administrador');
  const u = await c('POST', '/api/unidades', { nome: 'Fictícia A' });
  assert.strictEqual(u.status, 201);
  const conflito = await c('POST', `/api/unidades/${u.corpo.id}/apelidos`, { grafia: 'pa zanaga' });
  assert.strictEqual(conflito.status, 409);
  const ok = await c('POST', `/api/unidades/${u.corpo.id}/apelidos`, { grafia: 'Fict. A' });
  assert.strictEqual(ok.status, 201);
  const fora = await c('DELETE', `/api/unidades/${u.corpo.id}/apelidos/${ok.corpo.id}`);
  assert.strictEqual(fora.status, 204);
});

test('desativa e renomeia', async () => {
  const c = await logado('administrador');
  const u = await c('POST', '/api/unidades', { nome: 'Fictícia B' });
  const r = await c('PATCH', `/api/unidades/${u.corpo.id}`, { nome: 'Fictícia C', ativa: false });
  assert.strictEqual(r.corpo.nome, 'Fictícia C');
  assert.strictEqual(r.corpo.ativa, false);
});
