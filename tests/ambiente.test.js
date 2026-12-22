const { test } = require('node:test');
const assert = require('node:assert');
const { validarAmbiente } = require('../src/config/ambiente');

test('recusa JWT_SECRET ausente ou curto', () => {
  assert.throws(() => validarAmbiente({}), /JWT_SECRET/);
  assert.throws(() => validarAmbiente({ JWT_SECRET: 'curto' }), /32 caracteres/);
});

test('aceita JWT_SECRET com 32 caracteres ou mais', () => {
  assert.doesNotThrow(() => validarAmbiente({ JWT_SECRET: 'x'.repeat(32) }));
});

test('INATIVIDADE_MIN: recusa inválido, aceita vazio e positivo', () => {
  const base = { JWT_SECRET: 'x'.repeat(32) };
  for (const v of ['abc', '-5', '0']) assert.throws(() => validarAmbiente({ ...base, INATIVIDADE_MIN: v }), /INATIVIDADE_MIN/);
  for (const v of [undefined, '', '30', '1.5']) assert.doesNotThrow(() => validarAmbiente({ ...base, INATIVIDADE_MIN: v }));
});
