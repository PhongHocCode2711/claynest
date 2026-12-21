import test from 'node:test';
import assert from 'node:assert/strict';
import { quote, freeThreshold, restoreCart, selectPieces, pieces, readSnapshot, orderNumber } from '../catalog.js';

test('Vietnamese search ignores tone marks and translates đ', () => {
  assert.deepEqual(selectPieces({ query: '  DIA song ' }).map(p => p.id), ['song']);
  assert.equal(selectPieces({ query: 'men xanh reu' })[0].id, 'reu');
});

test('type and saved filters intersect and sorting leaves curated order intact', () => {
  const saved = new Set(['dem', 'reu', 'tram']);
  const before = pieces.map(p => p.id);
  const result = selectPieces({ type: 'Cốc & tách', saved, sort: 'high', query: '' });
  assert.deepEqual(result.map(p => p.id), ['dem', 'reu']);
  assert.deepEqual(pieces.map(p => p.id), before);
});

test('cart hydration drops stale IDs, clamps stock and ignores invalid counts', () => {
  assert.deepEqual(restoreCart({ missing: 1, reu: 100, tram: -3, sen: 1.5, dem: '1' }), { reu: 8 });
  assert.deepEqual(restoreCart(null), {});
});

test('shipping is free from the threshold including the exact boundary', () => {
  const cart = { dem: 1, song: 1, 'phu-sa': 2 };
  assert.equal(quote(cart).subtotal, freeThreshold);
  assert.equal(quote(cart).total, freeThreshold);
  assert.equal(quote(cart, 'express').total, freeThreshold + 55000);
  assert.equal(quote(cart).count, 4);
});

test('a small order includes shipping, a pickup or empty order does not', () => {
  assert.equal(quote({ reu: 2 }).total, 400000);
  assert.equal(quote({ reu: 2 }, 'pickup').total, 370000);
  assert.equal(quote({}, 'express').total, 0);
});

test('a new tab restores only valid products, favorites and order fields', () => {
  const order = { id: 123, method: 'pickup', cart: { reu: 1 } };
  const raw = JSON.stringify({
    cart: { reu: 4, missing: 1 }, saved: ['nang', 'nang', 'missing'],
    orders: [{ ...order, address: 'ignored' }, { ...order, method: 'bogus' }, null]
  });
  assert.deepEqual(readSnapshot(raw), { cart: { reu: 4 }, saved: ['nang'], orders: [order] });
});

test('clearing storage or sending malformed JSON leaves a usable empty shop', () => {
  for (const raw of [null, '{', 'false', '[]']) {
    assert.deepEqual(readSnapshot(raw), { cart: {}, saved: [], orders: [] });
  }
});

test('old and new receipts keep their identifiers after reloading the store', () => {
  const original = { id: 123, method: 'pickup', cart: { reu: 1 } };
  const current = { ...original, id: 456, prefix: 'CN' };
  const { orders } = readSnapshot(JSON.stringify({ orders: [current, original] }));
  assert.deepEqual(orders.map(orderNumber), ['CN-456', 'NEP-123']);
});
