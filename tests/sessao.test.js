const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const jwt = require('jsonwebtoken');
const { iniciar, criarUsuario, limpar } = require('./helpers');

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

const agora = () => Math.floor(Date.now() / 1000);
const token = (u, extra, opcoes = { expiresIn: '30m' }) =>
  jwt.sign({ sub: String(u.id), v: u.sessaoVersao, ...extra }, process.env.JWT_SECRET, opcoes);
const eu = (t) => fetch(`${s.base}/api/auth/eu`, { headers: { Cookie: `sessao=${t}`, 'X-Ouvidoria': '1' } });

test('sessão válida é reemitida a cada requisição com o mesmo início', async () => {
  const u = await criarUsuario();
  const ini = agora() - 3600;
  const res = await eu(token(u, { ini }));
  assert.strictEqual(res.status, 200);
  const novo = res.headers.getSetCookie()[0].split(';')[0].replace('sessao=', '');
  assert.strictEqual(jwt.verify(novo, process.env.JWT_SECRET).ini, ini);
});

test('passou de 8 horas desde o início: cai, mesmo ativo', async () => {
  const u = await criarUsuario();
  assert.strictEqual((await eu(token(u, { ini: agora() - 9 * 3600 }))).status, 401);
});

test('token vencido por inatividade cai', async () => {
  const u = await criarUsuario();
  const vencido = token(u, { ini: agora() - 3600, exp: agora() - 10 }, {});
  assert.strictEqual((await eu(vencido)).status, 401);
});
