const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');
const { AceiteTermo } = require('../src/models');
const termo = require('../src/services/termo');
const { VERSAO, termo: secoes, orientacoes } = require('../src/termo/conteudo');

const DIA = 24 * 3600 * 1000;
let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

async function logado(dados = {}) {
  const u = await criarUsuario(dados);
  const c = s.cliente();
  await c('POST', '/api/auth/entrar', { login: u.login, senha: SENHA });
  return { c, u };
}

test('situacao: nunca, versão antiga, vencido e em dia', () => {
  const agora = Date.now();
  assert.strictEqual(termo.situacao(null), 'nunca');
  assert.strictEqual(termo.situacao({ versao: '0', aceitoEm: new Date(agora) }, agora), 'versão antiga');
  assert.strictEqual(termo.situacao({ versao: VERSAO, aceitoEm: new Date(agora - 366 * DIA) }, agora), 'vencido');
  assert.strictEqual(termo.situacao({ versao: VERSAO, aceitoEm: new Date(agora - 364 * DIA) }, agora), 'em dia');
});

test('o texto só usa marcadores conhecidos', () => {
  for (const sec of [...secoes, ...orientacoes]) {
    assert.ok(sec.titulo && sec.itens.length);
    for (const item of sec.itens) {
      for (const m of item.matchAll(/\{(\w+)\}/g)) assert.ok(['controlador', 'encarregado', 'contato', 'incidente'].includes(m[1]), m[1]);
    }
  }
});

test('sem aceite, o sistema bloqueia e o aceite libera', async () => {
  const { c } = await logado({ termo: false });
  const bloqueado = await c('GET', '/api/manifestacoes');
  assert.strictEqual(bloqueado.status, 403);
  assert.strictEqual(bloqueado.corpo.codigo, 'termo');
  assert.strictEqual((await c('GET', '/api/auth/eu')).corpo.termoPendente, true);
  assert.strictEqual((await c('GET', '/api/termo')).status, 200);

  assert.strictEqual((await c('POST', '/api/termo/aceitar', { versao: VERSAO, confirmo: true })).status, 204);
  assert.strictEqual((await c('GET', '/api/manifestacoes')).status, 200);
  assert.strictEqual((await c('GET', '/api/auth/eu')).corpo.termoPendente, false);
  const linha = await AceiteTermo.findOne();
  assert.strictEqual(linha.versao, VERSAO);
  assert.ok(linha.ip);
});

test('recusa aceite sem confirmar ou com versão errada', async () => {
  const { c } = await logado({ termo: false });
  assert.strictEqual((await c('POST', '/api/termo/aceitar', { versao: VERSAO })).status, 400);
  assert.strictEqual((await c('POST', '/api/termo/aceitar', { versao: VERSAO, confirmo: false })).status, 400);
  assert.strictEqual((await c('POST', '/api/termo/aceitar', { versao: '0', confirmo: true })).status, 409);
  assert.strictEqual(await AceiteTermo.count(), 0);
});

test('aceite antigo, vencido ou de versão antiga volta a bloquear', async () => {
  const { c, u } = await logado({ termo: false });
  await AceiteTermo.create({ usuarioId: u.id, versao: VERSAO, aceitoEm: new Date(Date.now() - 366 * DIA) });
  assert.strictEqual((await c('GET', '/api/manifestacoes')).status, 403);
  await AceiteTermo.create({ usuarioId: u.id, versao: '0', aceitoEm: new Date() });
  assert.strictEqual((await c('GET', '/api/manifestacoes')).status, 403);
  // vale o aceite mais recente: limpa os anteriores para o de 364 dias ser o último
  await AceiteTermo.destroy({ where: {} });
  await AceiteTermo.create({ usuarioId: u.id, versao: VERSAO, aceitoEm: new Date(Date.now() - 364 * DIA) });
  assert.strictEqual((await c('GET', '/api/manifestacoes')).status, 200);
});

test('contatos vazios aparecem como não informado, preenchidos entram no texto', async () => {
  const { c } = await logado();
  const antes = { ...process.env };
  for (const k of ['LGPD_CONTROLADOR', 'LGPD_ENCARREGADO_NOME', 'LGPD_ENCARREGADO_CONTATO', 'LGPD_INCIDENTE_CONTATO']) delete process.env[k];
  let r = await c('GET', '/api/termo');
  assert.match(JSON.stringify(r.corpo.termo), /não informado/);
  process.env.LGPD_ENCARREGADO_NOME = 'Fulana Encarregada';
  process.env.LGPD_ENCARREGADO_CONTATO = 'dpo@exemplo.test';
  r = await c('GET', '/api/termo');
  const texto = JSON.stringify(r.corpo.termo);
  assert.match(texto, /Fulana Encarregada/);
  assert.match(texto, /dpo@exemplo\.test/);
  assert.deepStrictEqual(termo.contatosFaltando({ LGPD_CONTROLADOR: 'x' }).sort(), ['LGPD_ENCARREGADO_CONTATO', 'LGPD_ENCARREGADO_NOME']);
  Object.assign(process.env, antes);
});

test('administrador vê a situação do aceite de cada pessoa', async () => {
  const { c } = await logado({ login: 'adm', perfil: 'administrador' });
  await criarUsuario({ login: 'novo', termo: false });
  const lista = (await c('GET', '/api/usuarios')).corpo;
  assert.strictEqual(lista.find((u) => u.login === 'adm').termo.situacao, 'em dia');
  assert.strictEqual(lista.find((u) => u.login === 'novo').termo.situacao, 'nunca');
});

test('administrador sem aceite é barrado em todas as rotas protegidas, e o aceite libera', async () => {
  const rotas = ['/api/manifestacoes', '/api/usuarios', '/api/unidades', '/api/painel?ano=2026', '/api/aparencia'];
  const { c } = await logado({ login: 'adm', perfil: 'administrador', termo: false });
  for (const r of rotas) {
    const res = await c('GET', r);
    assert.strictEqual(res.status, 403, r);
    assert.strictEqual(res.corpo.codigo, 'termo', r);
  }
  assert.strictEqual((await c('POST', '/api/termo/aceitar', { versao: VERSAO, confirmo: true })).status, 204);
  for (const r of rotas) assert.strictEqual((await c('GET', r)).status, 200, r);
});

test('entrar informa termoPendente conforme o aceite', async () => {
  await criarUsuario({ login: 'sem', termo: false });
  await criarUsuario({ login: 'com' });
  const c = s.cliente();
  assert.strictEqual((await c('POST', '/api/auth/entrar', { login: 'sem', senha: SENHA })).corpo.termoPendente, true);
  assert.strictEqual((await s.cliente()('POST', '/api/auth/entrar', { login: 'com', senha: SENHA })).corpo.termoPendente, false);
});
