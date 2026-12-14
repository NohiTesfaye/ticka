const test = require('node:test');
const assert = require('node:assert');
const { sign, verifyToken } = require('../src/lib/verify');

const secret = 'test-secret';
const t = '11111111-1111-1111-1111-111111111111';
const e = '22222222-2222-2222-2222-222222222222';
const token = `${t}.${e}.${sign(t, e, secret)}`;

test('valid token verifies', () => {
  assert.deepStrictEqual(verifyToken(token, secret), { ticketId: t, eventId: e });
});
test('wrong secret is rejected', () => {
  assert.strictEqual(verifyToken(token, 'other'), null);
});
test('edited token is rejected', () => {
  const forged = token.replace(e, '33333333-3333-3333-3333-333333333333');
  assert.strictEqual(verifyToken(forged, secret), null);
});
test('garbage is rejected', () => {
  assert.strictEqual(verifyToken('abc', secret), null);
  assert.strictEqual(verifyToken(null, secret), null);
});
