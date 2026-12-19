const { test } = require('node:test');
const assert = require('node:assert');

const raiz = (...campos) => ({ querySelectorAll: () => campos });
const campo = (value, defaultValue) => ({ value, defaultValue });
const escolha = (...opcoes) => ({ options: opcoes.map(([selected, defaultSelected]) => ({ selected, defaultSelected })) });

test('detecta o que foi digitado ou escolhido e não salvo', async () => {
  const { temAlteracao } = await import('../frontend/src/naoSalvo.ts');
  assert.strictEqual(temAlteracao(null), false);
  assert.strictEqual(temAlteracao(raiz(campo('a', 'a'), escolha([true, true], [false, false]))), false);
  assert.strictEqual(temAlteracao(raiz(campo('a', ''))), true);
  assert.strictEqual(temAlteracao(raiz(escolha([false, true], [true, false]))), true);
});
