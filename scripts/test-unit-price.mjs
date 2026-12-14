import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNITS, compare, parseAmount, unitPrice } from '../src/lib/unit-price.js';
import { QUIZ_ROUNDS } from '../src/lib/quiz-rounds.js';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.005, `${actual} != ${expected}`);

test('単位ごとの比較単価', () => {
  close(unitPrice({ price: '300', amount: '200', unit: 'g' }).value, 150);
  close(unitPrice({ price: '4280', amount: '5', unit: 'kg' }).value, 85.6);
  close(unitPrice({ price: '228', amount: '900', unit: 'ml' }).value, 25.33);
  close(unitPrice({ price: '238', amount: '1', unit: 'L' }).value, 23.8);
  close(unitPrice({ price: '258', amount: '10', unit: '個' }).value, 25.8);
});

test('見出しのクイズと同じ答えになる', () => {
  const result = compare({ price: '238', amount: '1', unit: 'L' }, { price: '228', amount: '900', unit: 'ml' });
  assert.equal(result.status, 'a');
  assert.equal(result.diff, 1.53);
});

test('クイズは量が多いほうの値札が高く、得なのは多いほうと少ないほうの両方がある', () => {
  const winners = new Set();
  for (const { key, tags } of QUIZ_ROUNDS) {
    const { status } = compare(tags[0], tags[1]);
    assert.ok(status === 'a' || status === 'b', key);
    const size = ({ amount, unit }) => Number(amount) * UNITS[unit].factor;
    const [big, small] = size(tags[0]) > size(tags[1]) ? tags : [tags[1], tags[0]];
    assert.ok(Number(big.price) > Number(small.price), key);
    winners.add((status === 'a' ? tags[0] : tags[1]) === big ? 'big' : 'small');
  }
  assert.equal(winners.size, 2);
});

test('次元が違うものは比べない', () => {
  assert.equal(compare({ price: '100', amount: '100', unit: 'g' }, { price: '100', amount: '100', unit: 'ml' }).status, 'mismatch');
});

test('同じ単価と、入力の不足', () => {
  assert.equal(compare({ price: '100', amount: '1', unit: 'kg' }, { price: '10', amount: '100', unit: 'g' }).status, 'same');
  assert.equal(compare({ price: '', amount: '1', unit: 'kg' }, { price: '10', amount: '100', unit: 'g' }).status, 'incomplete');
});

test('全角と桁区切りを読み、0 や文字は受け付けない', () => {
  assert.equal(parseAmount('４，２８０'), 4280);
  assert.equal(parseAmount('1.5'), 1.5);
  assert.equal(parseAmount('0'), null);
  assert.equal(parseAmount('-3'), null);
  assert.equal(parseAmount('abc'), null);
});
