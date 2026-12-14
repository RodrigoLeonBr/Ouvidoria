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

const registrado = async () => (await acao(await criar(MINIMO), 'registrar')).corpo;
const unidades = async () => (await c('GET', '/api/unidades')).corpo;
const responder = (m, e, dados) => c('PATCH', `${BASE}/${m.id}/encaminhamentos/${e.id}`, { versao: m.versao, ...dados });

test('encaminha a duas unidades e só fica respondido com as duas respostas', async () => {
  const [u1, u2] = await unidades();
  let m = await registrado();
  m = (await acao(m, 'encaminhamentos', { unidadeId: u1.id, dataEnvio: '2026-12-01' })).corpo;
  assert.strictEqual(m.status, 'encaminhado');
  assert.strictEqual(m.encaminhamentos[0].prazo, '2026-12-16');
  m = (await acao(m, 'encaminhamentos', { unidadeId: u2.id })).corpo;
  m = (await acao(m, 'analise')).corpo;
  assert.strictEqual(m.status, 'em_analise');
  m = (await responder(m, m.encaminhamentos[0], { resposta: 'Resposta um' })).corpo;
  assert.strictEqual(m.status, 'em_analise');
  assert.ok(m.encaminhamentos[0].dataResposta);
  m = (await responder(m, m.encaminhamentos[1], { resposta: 'Resposta dois' })).corpo;
  assert.strictEqual(m.status, 'respondido');
  assert.ok(m.historico.some((h) => h.campo === `resposta (${u1.nome})`));
});

test('não encaminha rascunho nem unidade inexistente', async () => {
  const [u] = await unidades();
  assert.strictEqual((await acao(await criar(MINIMO), 'encaminhamentos', { unidadeId: u.id })).status, 400);
  assert.strictEqual((await acao(await registrado(), 'encaminhamentos', { unidadeId: 999999 })).status, 400);
});

test('remove encaminhamento sem resposta, nunca o respondido', async () => {
  const [u] = await unidades();
  let m = (await acao(await registrado(), 'encaminhamentos', { unidadeId: u.id })).corpo;
  const url = () => `${BASE}/${m.id}/encaminhamentos/${m.encaminhamentos[0].id}?versao=${m.versao}`;
  const respondida = (await responder(m, m.encaminhamentos[0], { resposta: 'ok' })).corpo;
  m = respondida;
  assert.strictEqual((await c('DELETE', url())).status, 400);
  m = (await responder(m, m.encaminhamentos[0], { resposta: '' })).corpo;
  m = (await c('DELETE', url())).corpo;
  assert.strictEqual(m.status, 'registrado');
  assert.strictEqual(m.encaminhamentos.length, 0);
});

test('lista com busca, status e unidade', async () => {
  const [u1, u2] = await unidades();
  await criar({ nome: 'Beltrana Inventada' });
  const m = await registrado();
  await acao(m, 'encaminhamentos', { unidadeId: u1.id });
  const total = async (qs) => (await c('GET', `${BASE}?${qs}`)).corpo.total;
  assert.strictEqual(await total(''), 2);
  assert.strictEqual(await total('q=Beltrana'), 1);
  assert.strictEqual(await total(`q=${m.reg}`), 1);
  assert.strictEqual(await total('status=encaminhado'), 1);
  assert.strictEqual(await total(`unidade=${u1.id}`), 1);
  assert.strictEqual(await total(`unidade=${u2.id}`), 0);
});

test('sugestões e textos', async () => {
  const [u] = await unidades();
  await criar({ motivo: 'Demora' });
  await criar({ motivo: 'Demora' });
  assert.deepStrictEqual((await c('GET', `${BASE}/sugestoes`)).corpo.motivo, ['Demora']);
  let m = await criar({ ...MINIMO, identificacao: 'Sigilo', nome: 'Fulano de Exemplo' });
  m = (await acao(m, 'registrar')).corpo;
  assert.strictEqual((await c('GET', `${BASE}/${m.id}/textos`)).corpo.carta, null);
  m = (await acao(m, 'encaminhamentos', { unidadeId: u.id })).corpo;
  await responder(m, m.encaminhamentos[0], { resposta: 'Atendido Fulano de Exemplo.' });
  const t = (await c('GET', `${BASE}/${m.id}/textos`)).corpo;
  assert.ok(t.carta.includes(m.reg));
  assert.ok(!t.carta.includes('Fulano'));
  assert.ok(!t.completo.includes('Fulano'));
});
