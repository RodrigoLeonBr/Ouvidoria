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

  // pré-carga dos textos (ao abrir a ficha) é só leitura: grava ver, nunca copiar
  await c('GET', `/api/manifestacoes/${m.id}/textos`);
  assert.strictEqual(await AcessoRegistro.count({ where: { acao: 'copiar' } }), 0);
  assert.strictEqual(await AcessoRegistro.count({ where: { acao: 'ver' } }), 1);

  const copiou = await c('POST', `/api/manifestacoes/${m.id}/copiou`);
  assert.strictEqual(copiou.status, 204);
  await c('POST', `/api/manifestacoes/${m.id}/copiou`);
  assert.strictEqual(await AcessoRegistro.count({ where: { acao: 'copiar' } }), 1);

  await AcessoRegistro.update({ em: new Date(Date.now() - 11 * 60 * 1000) }, { where: { acao: 'ver' } });
  await c('GET', `/api/manifestacoes/${m.id}`);
  assert.strictEqual(await AcessoRegistro.count({ where: { acao: 'ver' } }), 2);
});

test('registro inexistente não grava nada', async () => {
  const c = await logado('ana');
  assert.strictEqual((await c('GET', '/api/manifestacoes/999999')).status, 404);
  assert.strictEqual((await c('GET', '/api/manifestacoes/999999/textos')).status, 404);
  assert.strictEqual((await c('POST', '/api/manifestacoes/999999/copiou')).status, 404);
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

test('rotas que devolvem a ficha completa também gravam ver', async () => {
  const c = await logado('ana');
  const { Unidade } = require('../src/models');
  const u = await Unidade.findOne();
  const BASE = '/api/manifestacoes';
  const { corpo: criada } = await c('POST', BASE, {
    classificacao: 'Reclamação', identificacao: 'Identificado', meio: 'Telefônico', nome: 'Fulano de Exemplo',
  });
  assert.strictEqual(await AcessoRegistro.count(), 0);

  let m = criada;
  const passos = [
    ['PUT', () => c('PUT', `${BASE}/${m.id}`, { classificacao: 'Reclamação', identificacao: 'Identificado', meio: 'Telefônico', nome: 'Fulano de Exemplo', versao: m.versao })],
    ['registrar', () => c('POST', `${BASE}/${m.id}/registrar`, { versao: m.versao })],
    ['encaminhar', () => c('POST', `${BASE}/${m.id}/encaminhamentos`, { versao: m.versao, unidadeId: u.id })],
    ['encaminhar 2', () => c('POST', `${BASE}/${m.id}/encaminhamentos`, { versao: m.versao, unidadeId: u.id })],
    ['analise', () => c('POST', `${BASE}/${m.id}/analise`, { versao: m.versao })],
    ['responder', () => c('PATCH', `${BASE}/${m.id}/encaminhamentos/${m.encaminhamentos[0].id}`, { versao: m.versao, resposta: 'Ok' })],
    ['desfazer', () => c('DELETE', `${BASE}/${m.id}/encaminhamentos/${m.encaminhamentos[1].id}?versao=${m.versao}`)],
  ];
  for (const [nome, chamar] of passos) {
    await AcessoRegistro.destroy({ where: {} });
    const r = await chamar();
    assert.strictEqual(r.status, 200, nome);
    m = r.corpo;
    assert.strictEqual(await AcessoRegistro.count({ where: { acao: 'ver' } }), 1, nome);
  }
});
