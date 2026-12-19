const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { Op } = require('sequelize');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');
const { Aparencia } = require('../src/models');

let s;
let padrao;
before(async () => {
  s = await iniciar();
  // antes da limpeza de cada teste: o que as migrações deixaram
  padrao = await Aparencia.findAll({ order: [['id', 'ASC']] });
});
after(() => s.parar());
beforeEach(async () => {
  await limpar();
  await Aparencia.destroy({ where: { nome: { [Op.ne]: 'Azul Ouvidoria' } } });
  await Aparencia.update({ emUso: true }, { where: { nome: 'Azul Ouvidoria' } });
});

async function logado(perfil) {
  await criarUsuario({ perfil, login: perfil });
  const c = s.cliente();
  await c('POST', '/api/auth/entrar', { login: perfil, senha: SENHA });
  return c;
}

test('migrações criam os três perfis do modelo, com o azul claro em uso', () => {
  assert.deepStrictEqual(padrao.map((p) => [p.nome, p.paleta, p.fundo, p.emUso]), [
    ['Azul Ouvidoria', 'azul', 'claro', true],
    ['Verde Saúde', 'verde', 'claro', false],
    ['Azul noturno', 'azul', 'escuro', false],
  ]);
});

test('perfil em uso é público: a tela de entrar precisa dele', async () => {
  const r = await s.cliente()('GET', '/api/aparencia/atual');
  assert.deepStrictEqual(r.corpo, { paleta: 'azul', fundo: 'claro' });
});

test('ouvidor não lista nem altera', async () => {
  const c = await logado('ouvidor');
  assert.strictEqual((await c('GET', '/api/aparencia')).status, 403);
  assert.strictEqual((await c('POST', '/api/aparencia', { nome: 'X1', paleta: 'verde', fundo: 'claro' })).status, 403);
});

test('administrador cria e aplica; só um fica em uso', async () => {
  const c = await logado('administrador');
  const novo = await c('POST', '/api/aparencia', { nome: 'Noite', paleta: 'roxo', fundo: 'escuro' });
  assert.strictEqual(novo.status, 201);
  assert.strictEqual((await c('POST', `/api/aparencia/${novo.corpo.id}/aplicar`)).status, 204);
  assert.deepStrictEqual((await c('GET', '/api/aparencia/atual')).corpo, { paleta: 'roxo', fundo: 'escuro' });
  assert.strictEqual(await Aparencia.count({ where: { emUso: true } }), 1);
});

test('recusa paleta desconhecida e perfil inexistente', async () => {
  const c = await logado('administrador');
  assert.strictEqual((await c('POST', '/api/aparencia', { nome: 'Y1', paleta: 'rosa', fundo: 'claro' })).status, 400);
  assert.strictEqual((await c('POST', '/api/aparencia/999999/aplicar')).status, 404);
});
