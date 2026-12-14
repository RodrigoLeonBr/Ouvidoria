const { test } = require('node:test');
const assert = require('node:assert');
const { somarDias, hoje } = require('../src/services/datas');
const { montarCarta, textoCompleto, ocultar, arrumar } = require('../src/services/carta');

const base = {
  reg: '45674',
  protocolo: '123456',
  identificacao: 'Identificado',
  classificacao: 'Reclamação',
  nome: 'Fulano de Exemplo',
  telefone: '1900000000',
  relato: 'Relato inventado de Fulano de Exemplo.',
  dataRegistro: '2026-12-01',
  encaminhamentos: [
    { unidade: { nome: 'PA Zanaga' }, resposta: 'Resposta   um.\n\n\n\nFim.' },
    { unidade: { nome: 'UVISA' }, resposta: null },
  ],
};

test('soma dias virando o ano', () => {
  assert.strictEqual(somarDias('2026-12-25', 15), '2027-01-09');
  assert.match(hoje(), /^\d{4}-\d{2}-\d{2}$/);
});

test('arruma espaços e linhas em branco', () => {
  assert.strictEqual(arrumar('  a   b \r\n\r\n\r\n\r\n c  '), 'a b\n\nc');
});

test('carta identificada traz nome, REG e só unidades com resposta', () => {
  const c = montarCarta(base, '2026-12-13');
  assert.ok(c.startsWith('Americana, 13 de dezembro de 2026.'));
  assert.ok(c.includes('Cidadão: Fulano de Exemplo   REG - 45674  123456'));
  assert.ok(c.includes('no dia 01/12/2026 e encaminhada à unidade PA Zanaga'));
  assert.ok(c.includes('Resposta um.\n\nFim.'));
  assert.ok(!c.includes('UVISA'));
});

test('sem resposta não há carta', () => {
  assert.strictEqual(montarCarta({ ...base, encaminhamentos: [] }, '2026-12-13'), null);
});

test('sigilo e anônimo saem sem identificação', () => {
  for (const identificacao of ['Sigilo', 'Anônimo']) {
    const m = {
      ...base,
      identificacao,
      encaminhamentos: [{ unidade: { nome: 'UVISA' }, resposta: 'Sr. fulano de exemplo foi atendido.' }],
    };
    for (const texto of [montarCarta(m, '2026-12-13'), textoCompleto(m)]) {
      assert.ok(!/fulano de exemplo/i.test(texto), texto);
      assert.ok(!texto.includes('1900000000'), texto);
      assert.ok(texto.includes('45674'));
    }
  }
});

test('copiar tudo identificado traz os campos preenchidos', () => {
  const t = textoCompleto(base);
  assert.ok(t.includes('Nome: Fulano de Exemplo'));
  assert.ok(t.includes('Telefone: 1900000000'));
  assert.ok(!t.includes('E-mail:'));
});

test('ocultar aceita nome com caracteres especiais', () => {
  assert.strictEqual(ocultar('oi A (b) ok', 'A (b)'), 'oi [identificação removida] ok');
});

test('cópia na tela também oculta o nome em Anônimo e Sigilo', async () => {
  const { semNome } = await import('../frontend/src/copiar.ts');
  const texto = 'Sr. fulano  de exemplo ligou.';
  assert.strictEqual(semNome(texto, 'Sigilo', 'Fulano de Exemplo'), 'Sr. [identificação removida] ligou.');
  assert.strictEqual(semNome(texto, 'Identificado', 'Fulano de Exemplo'), texto);
});
