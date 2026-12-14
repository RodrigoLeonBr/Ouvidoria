const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

async function logado(perfil, login) {
  const usuario = await criarUsuario({ perfil, login });
  const c = s.cliente();
  await c('POST', '/api/auth/entrar', { login, senha: SENHA });
  return { c, usuario };
}

test('ouvidor não administra usuários', async () => {
  const { c } = await logado('ouvidor', 'ouvidor1');
  assert.strictEqual((await c('GET', '/api/usuarios')).status, 403);
});

test('cria usuário com senha temporária que exige troca', async () => {
  const { c } = await logado('administrador', 'admin1');
  const r = await c('POST', '/api/usuarios', { nome: 'Nova Pessoa', login: 'nova', perfil: 'ouvidor' });
  assert.strictEqual(r.status, 201);
  const n = s.cliente();
  const entrada = await n('POST', '/api/auth/entrar', { login: 'nova', senha: r.corpo.senhaTemporaria });
  assert.strictEqual(entrada.corpo.trocarSenha, true);
});

test('login repetido devolve 409', async () => {
  const { c } = await logado('administrador', 'admin1');
  const r = await c('POST', '/api/usuarios', { nome: 'Outra Pessoa', login: 'admin1', perfil: 'ouvidor' });
  assert.strictEqual(r.status, 409);
});

test('desativar derruba a sessão', async () => {
  const admin = await logado('administrador', 'admin1');
  const outro = await logado('ouvidor', 'ouvidor1');
  await admin.c('PATCH', `/api/usuarios/${outro.usuario.id}`, { ativo: false });
  assert.strictEqual((await outro.c('GET', '/api/auth/eu')).status, 401);
});

test('redefinir senha invalida a antiga', async () => {
  const admin = await logado('administrador', 'admin1');
  const outro = await logado('ouvidor', 'ouvidor1');
  const r = await admin.c('POST', `/api/usuarios/${outro.usuario.id}/redefinir-senha`);
  assert.strictEqual(r.status, 200);
  assert.strictEqual((await outro.c('GET', '/api/auth/eu')).status, 401);
  const antiga = await s.cliente()('POST', '/api/auth/entrar', { login: 'ouvidor1', senha: SENHA });
  assert.strictEqual(antiga.status, 401);
});

test('administrador não desativa nem rebaixa a si mesmo', async () => {
  const { c, usuario } = await logado('administrador', 'admin1');
  assert.strictEqual((await c('PATCH', `/api/usuarios/${usuario.id}`, { ativo: false })).status, 400);
  assert.strictEqual((await c('PATCH', `/api/usuarios/${usuario.id}`, { perfil: 'ouvidor' })).status, 400);
});
