const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');
const { AcessoRegistro } = require('../src/models');

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

async function logado(login, perfil = 'ouvidor') {
  await criarUsuario({ login, perfil });
  const c = s.cliente();
  await c('POST', '/api/auth/entrar', { login, senha: SENHA });
  return c;
}

test('abrir grava ver, copiar grava copiar, lista não grava, repetição em 10 min não duplica', async () => {
  const c = await logado('ana');
  const { corpo: m } = await c('POST', '/api/manifestacoes', { identificacao: 'Identificado', nome: 'Fulano de Exemplo' });

  await c('GET', '/api/manifestacoes');
  assert.strictEqual(await AcessoRegistro.count(), 0);

  await c('GET', `/api/manifestacoes/${m.id}`);
  await c('GET', `/api/manifestacoes/${m.id}`);
  assert.strictEqual(await AcessoRegistro.count({ where: { acao: 'ver' } }), 1);

  await c('GET', `/api/manifestacoes/${m.id}/textos`);
  assert.strictEqual(await AcessoRegistro.count({ where: { acao: 'copiar' } }), 1);

  await AcessoRegistro.update({ em: new Date(Date.now() - 11 * 60 * 1000) }, { where: { acao: 'ver' } });
  await c('GET', `/api/manifestacoes/${m.id}`);
  assert.strictEqual(await AcessoRegistro.count({ where: { acao: 'ver' } }), 2);
});

test('registro inexistente não grava nada', async () => {
  const c = await logado('ana');
  assert.strictEqual((await c('GET', '/api/manifestacoes/999999')).status, 404);
  assert.strictEqual(await AcessoRegistro.count(), 0);
});

test('só o administrador lê a trilha, sem nome do cidadão', async () => {
  const ouvidora = await logado('ana');
  const { corpo: m } = await ouvidora('POST', '/api/manifestacoes', { identificacao: 'Identificado', nome: 'Fulano de Exemplo' });
  await ouvidora('GET', `/api/manifestacoes/${m.id}`);
  assert.strictEqual((await ouvidora('GET', '/api/acessos')).status, 403);

  const adm = await logado('adm', 'administrador');
  const r = await adm('GET', '/api/acessos');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.corpo.total, 1);
  assert.deepStrictEqual(Object.keys(r.corpo.itens[0]).sort(), ['acao', 'em', 'id', 'reg', 'usuario']);
  assert.strictEqual(r.corpo.itens[0].usuario, 'Pessoa Teste');
  assert.ok(!JSON.stringify(r.corpo).includes('Fulano'));

  const filtrado = await adm('GET', '/api/acessos?usuario=999999');
  assert.strictEqual(filtrado.corpo.total, 0);
});
