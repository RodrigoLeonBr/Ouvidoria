const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { iniciar, criarUsuario, limpar, SENHA } = require('./helpers');
const { problema } = require('../src/services/senha');

const eu = { login: 'maria.souza', nome: 'Maria Aparecida Souza' };

test('recusa as senhas fracas', () => {
  const fracas = [
    'senha1234567', 'Password12345', 'qwertyuiop123', 'ouvidoria2026',
    'maria.souza#2026', 'mariaaparecida99', 'aaaaaaaaaaaa', 'abcdef-xyz-pq', '1234567890ab', 'zyxwvu-boa-tarde',
  ];
  for (const f of fracas) assert.ok(problema(f, eu), f);
});

test('aceita frases longas', () => {
  for (const ok of ['cafe-com-pao-na-chapa', 'Minha gata dorme no sofa', 'outra-senha-boa']) {
    assert.strictEqual(problema(ok, eu), null, ok);
  }
});

test('nome so vale como palavra inteira em frases; simbolos repetidos recusados', () => {
  assert.strictEqual(problema('Adoro ler prosa antiga', { login: 'rosa.maria', nome: 'Rosa Maria' }), null);
  assert.strictEqual(problema('Eu adoro limao com prosa', { login: 'ana.lima', nome: 'Ana Lima' }), null);
  assert.ok(problema('maria.souza#2026', eu));
  assert.ok(problema('lima-e-maria-1', { login: 'ana', nome: 'Ana Maria Lima' }));
  assert.ok(problema('mariaaparecida99', eu));
  assert.ok(problema('!!!!!!!!!!!!', eu));
});

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());
beforeEach(limpar);

test('a troca de senha recusa a fraca com 400 e a mensagem', async () => {
  await criarUsuario({ login: 'ana', nome: 'Ana Maria Lima' });
  const c = s.cliente();
  await c('POST', '/api/auth/entrar', { login: 'ana', senha: SENHA });
  const curta = await c('POST', '/api/auth/senha', { atual: SENHA, nova: 'curta' });
  assert.strictEqual(curta.status, 400);
  const comum = await c('POST', '/api/auth/senha', { atual: SENHA, nova: 'senha1234567' });
  assert.strictEqual(comum.status, 400);
  assert.match(comum.corpo.erro, /comum/);
  const nome = await c('POST', '/api/auth/senha', { atual: SENHA, nova: 'lima-e-maria-1' });
  assert.strictEqual(nome.status, 400);
  assert.strictEqual((await c('POST', '/api/auth/senha', { atual: SENHA, nova: 'cafe-com-pao-na-chapa' })).status, 200);
});
