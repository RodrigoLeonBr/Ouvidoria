const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

const entrar = (c, senha = SENHA, login = 'teste') => c('POST', '/api/auth/entrar', { login, senha });

test('entra com senha certa e consulta a própria conta', async () => {
  await criarUsuario();
  const c = s.cliente();
  assert.strictEqual((await entrar(c)).status, 200);
  const eu = await c('GET', '/api/auth/eu');
  assert.strictEqual(eu.corpo.login, 'teste');
  assert.strictEqual(eu.corpo.senhaHash, undefined);
});

test('senha errada, login inexistente e inativo recebem a mesma resposta', async () => {
  await criarUsuario();
  await criarUsuario({ login: 'inativo', ativo: false });
  const c = s.cliente();
  const respostas = [await entrar(c, 'errada-errada'), await entrar(c, SENHA, 'ninguem'), await entrar(c, SENHA, 'inativo')];
  for (const r of respostas) {
    assert.strictEqual(r.status, 401);
    assert.strictEqual(r.corpo.erro, 'Login ou senha inválidos');
  }
});

test('bloqueia após 5 falhas', async () => {
  await criarUsuario();
  const c = s.cliente();
  for (let i = 0; i < 5; i++) await entrar(c, 'errada-errada');
  assert.strictEqual((await entrar(c)).status, 429);
});

test('primeiro acesso só libera a troca de senha', async () => {
  await criarUsuario({ trocarSenha: true, perfil: 'administrador' });
  const c = s.cliente();
  await entrar(c);
  assert.strictEqual((await c('GET', '/api/unidades')).status, 403);
  const troca = await c('POST', '/api/auth/senha', { atual: SENHA, nova: 'outra-senha-boa' });
  assert.strictEqual(troca.status, 200);
  assert.strictEqual((await c('GET', '/api/unidades')).status, 200);
});

test('trocar a senha derruba as outras sessões', async () => {
  await criarUsuario();
  const a = s.cliente();
  const b = s.cliente();
  await entrar(a);
  await entrar(b);
  await a('POST', '/api/auth/senha', { atual: SENHA, nova: 'outra-senha-boa' });
  assert.strictEqual((await a('GET', '/api/auth/eu')).status, 200);
  assert.strictEqual((await b('GET', '/api/auth/eu')).status, 401);
});

test('gravação sem o cabeçalho próprio é recusada', async () => {
  await criarUsuario();
  const r = await s.cliente()('POST', '/api/auth/entrar', { login: 'teste', senha: SENHA }, {});
  assert.strictEqual(r.status, 403);
});
