const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');

let s;
let c;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(async () => {
  await limpar();
  await criarUsuario();
  c = s.cliente();
  await c('POST', '/api/auth/entrar', { login: 'teste', senha: SENHA });
});

const BASE = '/api/manifestacoes';
const MINIMO = { classificacao: 'Reclamação', identificacao: 'Identificado', meio: 'Telefônico' };
const criar = async (dados = {}) => (await c('POST', BASE, dados)).corpo;
const acao = (m, nome, corpo = {}) => c('POST', `${BASE}/${m.id}/${nome}`, { versao: m.versao, ...corpo });
const editar = (m, dados) => c('PUT', `${BASE}/${m.id}`, { ...dados, versao: m.versao });

test('exige login', async () => {
  assert.strictEqual((await s.cliente()('GET', BASE)).status, 401);
});

test('rascunho aceita tudo vazio e não tem REG', async () => {
  const r = await c('POST', BASE, {});
  assert.strictEqual(r.status, 201);
  assert.strictEqual(r.corpo.status, 'rascunho');
  assert.strictEqual(r.corpo.reg, null);
  assert.strictEqual(r.corpo.versao, 1);
});

test('edita e guarda o histórico do campo', async () => {
  const m = await criar({ assunto: 'antes' });
  const r = await editar(m, { assunto: 'depois' });
  assert.strictEqual(r.corpo.assunto, 'depois');
  const h = r.corpo.historico.find((x) => x.campo === 'assunto');
  assert.deepStrictEqual([h.antes, h.depois, h.usuario.nome], ['antes', 'depois', 'Pessoa Teste']);
  assert.strictEqual(h.usuario.senhaHash, undefined);
});

test('recusa gravação sobre versão antiga', async () => {
  const m = await criar();
  await editar(m, { assunto: 'primeiro' });
  assert.strictEqual((await editar(m, { assunto: 'segundo' })).status, 409);
});

test('valor fora da lista é recusado', async () => {
  assert.strictEqual((await c('POST', BASE, { classificacao: 'Outra' })).status, 400);
});

test('só rascunho pode ser excluído', async () => {
  const rascunho = await criar();
  assert.strictEqual((await c('DELETE', `${BASE}/${rascunho.id}?versao=1`)).status, 204);
  assert.strictEqual((await c('GET', `${BASE}/${rascunho.id}`)).status, 404);
  const m = await criar(MINIMO);
  const r = (await acao(m, 'registrar')).corpo;
  assert.strictEqual((await c('DELETE', `${BASE}/${r.id}?versao=${r.versao}`)).status, 400);
});

test('registrar exige o mínimo', async () => {
  const r = await acao(await criar(), 'registrar');
  assert.strictEqual(r.status, 400);
  assert.ok(r.corpo.erro.includes('Classificação'));
});

test('REG é sequencial e sem repetição mesmo em paralelo', async () => {
  const rascunhos = [];
  for (let i = 0; i < 5; i++) rascunhos.push(await criar(MINIMO));
  const rs = await Promise.all(rascunhos.map((m) => acao(m, 'registrar')));
  assert.deepStrictEqual(rs.map((r) => r.corpo.reg).sort(), ['45674', '45675', '45676', '45677', '45678']);
  assert.strictEqual(rs[0].corpo.status, 'registrado');
  assert.ok(rs[0].corpo.dataRegistro);
});

test('registrado não perde os campos obrigatórios', async () => {
  const m = (await acao(await criar(MINIMO), 'registrar')).corpo;
  assert.strictEqual((await editar(m, {})).status, 400);
});

test('conclui e reabre', async () => {
  let m = await criar(MINIMO);
  assert.strictEqual((await acao(m, 'concluir')).status, 400);
  m = (await acao(m, 'registrar')).corpo;
  m = (await acao(m, 'concluir')).corpo;
  assert.strictEqual(m.status, 'concluido');
  assert.ok(m.dataConclusao);
  m = (await acao(m, 'reabrir')).corpo;
  assert.strictEqual(m.status, 'registrado');
  assert.strictEqual(m.dataConclusao, null);
  assert.ok(m.historico.some((h) => h.campo === 'status' && h.depois === 'concluido'));
});
