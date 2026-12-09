import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickDistinct } from '../../utils/featured';

type Item = { id: number; group: string };
const byGroup = (item: Item) => item.group;
const makeItems = (groups: string[]): Item[] => groups.map((group, id) => ({ id, group }));

test('returns an empty list when there are no items', () => {
  assert.deepEqual(pickDistinct([], byGroup), []);
});

test('returns the only item when there is one', () => {
  const items = makeItems(['a']);
  assert.deepEqual(pickDistinct(items, byGroup), items);
});

test('returns both items when there are two with different keys', () => {
  const items = makeItems(['a', 'b']);
  const picked = pickDistinct(items, byGroup);
  assert.equal(picked.length, 2);
  assert.deepEqual([...picked].sort((x, y) => x.id - y.id), items);
});

test('caps the result at max, three by default', () => {
  const items = makeItems(['a', 'b', 'c', 'd', 'e', 'f']);
  assert.equal(pickDistinct(items, byGroup).length, 3);
  assert.equal(pickDistinct(items, byGroup, 2).length, 2);
  assert.equal(pickDistinct(items, byGroup, 0).length, 0);
});

test('items with the same key collapse to one', () => {
  const items = makeItems(['a', 'a', 'b']);
  const picked = pickDistinct(items, byGroup);
  assert.equal(picked.length, 2);
  assert.deepEqual(picked.map(byGroup).sort(), ['a', 'b']);
});

test('never returns duplicate keys or more than max, over many random runs', () => {
  const items = makeItems(['a', 'a', 'b', 'b', 'b', 'c', 'd', 'd', 'e']);
  for (let run = 0; run < 200; run++) {
    const picked = pickDistinct(items, byGroup, 3);
    const keys = picked.map(byGroup);
    assert.equal(new Set(keys).size, keys.length);
    assert.equal(picked.length, 3);
  }
});

test('does not mutate the input array', () => {
  const items = makeItems(['a', 'b', 'c', 'd', 'e']);
  const snapshot = [...items];
  pickDistinct(items, byGroup, 3, () => 0);
  assert.deepEqual(items, snapshot);
  pickDistinct(items, byGroup);
  assert.deepEqual(items, snapshot);
});

test('uses the injected random function deterministically', () => {
  const items = makeItems(['a', 'b', 'c', 'd']);
  // random() = 0 always swaps with index 0: [a,b,c,d] -> [b,c,d,a] -> ... fixed order
  const first = pickDistinct(items, byGroup, 3, () => 0);
  const second = pickDistinct(items, byGroup, 3, () => 0);
  assert.deepEqual(first, second);
  assert.deepEqual(first.map(i => i.id), [1, 2, 3]);
  // random() just below 1 always keeps the element in place: original order
  const identity = pickDistinct(items, byGroup, 3, () => 0.999999);
  assert.deepEqual(identity.map(i => i.id), [0, 1, 2]);
});

test('terminates when every item shares one key', () => {
  const items = makeItems(['a', 'a', 'a', 'a', 'a']);
  const picked = pickDistinct(items, byGroup);
  assert.equal(picked.length, 1);
});
