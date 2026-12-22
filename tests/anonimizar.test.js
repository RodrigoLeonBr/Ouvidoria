const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');
const { nomeParaLista } = require('../src/services/anonimizar');

test('iniciais, ignorando partículas', () => {
  assert.strictEqual(nomeParaLista({ identificacao: 'Identificado', nome: 'Maria da Silva Souza' }), 'M. S. S.');
  assert.strictEqual(nomeParaLista({ identificacao: 'Identificado', nome: 'Ana' }), 'A.');
  assert.strictEqual(nomeParaLista({ identificacao: 'Identificado', nome: '  joão   dos  santos ' }), 'J. S.');
  assert.strictEqual(nomeParaLista({ identificacao: 'Identificado', nome: 'Érica Lima' }), 'É. L.');
});

test('vazio, Sigilo e Anônimo', () => {
  assert.strictEqual(nomeParaLista({ identificacao: 'Identificado', nome: '' }), null);
  assert.strictEqual(nomeParaLista({ identificacao: null, nome: null }), null);
  assert.strictEqual(nomeParaLista({ identificacao: 'Sigilo', nome: 'Fulano de Exemplo' }), 'XXXX');
  assert.strictEqual(nomeParaLista({ identificacao: 'Anônimo', nome: 'Fulano de Exemplo' }), null);
});

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

test('a lista nunca devolve o nome completo; a ficha devolve', async () => {
  await criarUsuario();
  const c = s.cliente();
  await c('POST', '/api/auth/entrar', { login: 'teste', senha: SENHA });
  const ident = await c('POST', '/api/manifestacoes', { identificacao: 'Identificado', nome: 'Maria da Silva Souza' });
  await c('POST', '/api/manifestacoes', { identificacao: 'Sigilo', nome: 'Fulano de Exemplo' });
  await c('POST', '/api/manifestacoes', { identificacao: 'Anônimo', nome: 'Beltrano de Exemplo' });

  const lista = await c('GET', '/api/manifestacoes');
  assert.deepStrictEqual(lista.corpo.itens.map((i) => i.nome), [null, 'XXXX', 'M. S. S.']);
  const bruto = JSON.stringify(lista.corpo);
  for (const nome of ['Maria', 'Silva', 'Souza', 'Fulano', 'Beltrano']) assert.ok(!bruto.includes(nome), nome);

  const achada = await c('GET', '/api/manifestacoes?q=Fulano');
  assert.deepStrictEqual(achada.corpo.itens.map((i) => i.nome), ['XXXX']);

  const ficha = await c('GET', `/api/manifestacoes/${ident.corpo.id}`);
  assert.strictEqual(ficha.corpo.nome, 'Maria da Silva Souza');
});
