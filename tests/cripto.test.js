const { test } = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { cifrar, decifrar } = require('../scripts/cripto');

const CLI = path.join(__dirname, '..', 'scripts', 'cripto.js');

test('cifra e decifra, e o texto cifrado não revela o conteúdo', () => {
  const claro = Buffer.from('INSERT INTO manifestacao VALUES (1, "Fulano de Tal");');
  const c = cifrar(claro, 'frase longa e boa para teste');
  assert.ok(!c.includes('Fulano'));
  assert.deepStrictEqual(decifrar(c, 'frase longa e boa para teste'), claro);
});

test('senha errada ou arquivo adulterado falha', () => {
  const c = cifrar(Buffer.from('dados'), 'senha certa');
  assert.throws(() => decifrar(c, 'senha errada'), /senha errada ou arquivo corrompido/);
  c[c.length - 20] ^= 1;
  assert.throws(() => decifrar(c, 'senha certa'), /senha errada ou arquivo corrompido/);
  assert.throws(() => decifrar(Buffer.from('lixo qualquer'), 'x'), /não é um dump cifrado/);
});

test('cada cifragem usa sal e iv novos', () => {
  const a = cifrar(Buffer.from('igual'), 's');
  const b = cifrar(Buffer.from('igual'), 's');
  assert.notDeepStrictEqual(a, b);
});

test('linha de comando: enc | dec pela entrada e saída padrão', () => {
  const env = { ...process.env, DUMP_SENHA: 'senha do teste de linha de comando' };
  const enc = spawnSync('node', [CLI, 'enc'], { input: 'conteudo do dump', env });
  assert.strictEqual(enc.status, 0);
  const dec = spawnSync('node', [CLI, 'dec'], { input: enc.stdout, env });
  assert.strictEqual(dec.status, 0);
  assert.strictEqual(dec.stdout.toString(), 'conteudo do dump');
  const semSenha = spawnSync('node', [CLI, 'dec'], { input: enc.stdout, env: { ...process.env, DUMP_SENHA: '' } });
  assert.notStrictEqual(semSenha.status, 0);
});
