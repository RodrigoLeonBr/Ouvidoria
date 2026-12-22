const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { iniciar } = require('./helpers');

let s;
before(async () => { s = await iniciar(); });
after(() => s.parar());

test('API responde com cabeçalhos de segurança', async () => {
  const res = await fetch(`${s.base}/api/aparencia/atual`);
  assert.strictEqual(res.headers.get('x-content-type-options'), 'nosniff');
  assert.strictEqual(res.headers.get('x-frame-options'), 'DENY');
  assert.match(res.headers.get('content-security-policy'), /default-src 'none'/);
  assert.strictEqual(res.headers.get('x-powered-by'), null);
});
