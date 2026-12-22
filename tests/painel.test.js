const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');
const { Manifestacao, Encaminhamento, Unidade } = require('../src/models');
const { hoje, somarDias } = require('../src/services/datas');

let s;
let c;
let usuario;
let unidade;
const rotulos = new Map();
before(async () => { s = await iniciar(); unidade = await Unidade.findOne(); });
after(() => s.parar());
beforeEach(async () => {
  rotulos.clear();
  await limpar();
  usuario = await criarUsuario();
  c = s.cliente();
  await c('POST', '/api/auth/entrar', { login: 'teste', senha: SENHA });
});

// dias em relação a hoje; `prazo` cria um encaminhamento sem resposta
async function registro(nome, { status = 'encaminhado', registrado = 0, prazo, concluido, ...resto } = {}) {
  const m = await Manifestacao.create({
    nome, status, criadoPor: usuario.id, classificacao: 'Reclamação',
    dataRegistro: somarDias(hoje(), -registrado),
    dataConclusao: concluido === undefined ? null : somarDias(hoje(), -concluido),
    ...resto,
  });
  rotulos.set(m.id, nome);
  if (prazo !== undefined) {
    await Encaminhamento.create({ manifestacaoId: m.id, unidadeId: unidade.id, dataEnvio: hoje(), prazo: somarDias(hoje(), prazo) });
  }
  return m;
}

const nomes = async (situacao) => (await c('GET', `/api/manifestacoes?situacao=${situacao}`)).corpo.itens.map((m) => rotulos.get(m.id)).sort();

test('conta e filtra cada situação, sem rascunho, concluído nem legado', async () => {
  await registro('atrasado', { prazo: -1 });
  await registro('vence hoje', { prazo: 0 });
  await registro('vence em 3', { prazo: 3 });
  await registro('vence em 4', { prazo: 4 });
  await registro('devolver', { status: 'respondido' });
  await registro('sem unidade', { status: 'registrado' });
  await registro('rascunho', { status: 'rascunho' });
  await registro('concluído', { status: 'concluido', prazo: -5, concluido: 0 });
  await registro('legado', { prazo: -900, dataRegistro: '2025-12-31' });

  assert.deepStrictEqual((await c('GET', '/api/manifestacoes/contadores')).corpo, { atrasado: 1, vencer: 2, devolver: 1, sem: 1 });
  assert.deepStrictEqual(await nomes('atrasado'), ['atrasado']);
  assert.deepStrictEqual(await nomes('vencer'), ['vence em 3', 'vence hoje']);
  assert.deepStrictEqual(await nomes('pendente'), ['atrasado', 'devolver', 'sem unidade', 'vence em 3', 'vence hoje']);
});

test('painel: indicadores de um ano', async () => {
  const fixo = (nome, dataRegistro, dataConclusao, resto) => registro(nome, {
    status: dataConclusao ? 'concluido' : 'registrado', dataRegistro, dataConclusao, ...resto,
  });
  await fixo('a', '2025-01-10', '2025-01-20', { motivo: 'Demora' });
  await fixo('b', '2025-01-10', '2025-02-19', { classificacao: 'Elogio' });
  await fixo('c', '2025-03-05', null, { motivo: 'Demora', prazo: 0 });
  await fixo('fora do ano', '2024-03-05', null);

  const p = (await c('GET', '/api/painel?ano=2025')).corpo;
  assert.deepStrictEqual(
    [p.total, p.fechadas, p.abertas, p.pctFechadas, p.tempoMedio, p.mediana, p.no15, p.no30, p.foraDoPrazo],
    [3, 2, 1, 67, 25, 25, 1, 1, 1],
  );
  assert.deepStrictEqual(p.porMes[0], { mes: 1, fechadas: 2, abertas: 0 });
  assert.deepStrictEqual(p.motivos, [{ nome: 'Demora', n: 2 }]);
  assert.deepStrictEqual(p.porUnidade.map((u) => [u.id, u.nome, u.total]), [[unidade.id, unidade.nome, 1]]);
  assert.strictEqual((await c('GET', `/api/painel?ano=2025&unidade=${unidade.id}`)).corpo.total, 1);
  assert.strictEqual((await c('GET', '/api/painel?ano=2025&de=2&ate=3')).corpo.total, 1);
});

test('painel exige login', async () => {
  assert.strictEqual((await s.cliente()('GET', '/api/painel')).status, 401);
});
