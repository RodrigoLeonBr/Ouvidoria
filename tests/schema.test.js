process.env.NODE_ENV = 'test';
const { test, after } = require('node:test');
const assert = require('node:assert');
const { sequelize, Unidade } = require('../src/models');
const { chave } = require('../src/services/unidades');

after(() => sequelize.close());

test('migrações carregam as unidades iniciais', async () => {
  assert.strictEqual(await Unidade.count(), 26);
  assert.ok(await Unidade.findOne({ where: { chave: chave('Central de Regulação') } }));
});

test('chave ignora acento, caixa e espaço duplo', () => {
  assert.strictEqual(chave('  PA  ZANAGA '), chave('PA Zanaga'));
  assert.strictEqual(chave('Assistência Farmacêutica'), 'assistencia farmaceutica');
});
