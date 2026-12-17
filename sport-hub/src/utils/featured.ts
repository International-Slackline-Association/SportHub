/**
 * Picks up to `max` items with distinct keys, in random order.
 * Shuffles a copy (Fisher-Yates), then keeps the first item for each key.
 * Returns fewer than `max` items when there are not enough distinct keys.
 */
export function pickDistinct<T>(
  items: readonly T[],
  key: (item: T) => unknown,
  max = 3,
  random: () => number = Math.random,
): T[] {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const seen = new Set<unknown>();
  const picked: T[] = [];
  for (const item of shuffled) {
    if (picked.length >= max) break;
    const k = key(item);
    if (seen.has(k)) continue;
    seen.add(k);
    picked.push(item);
  }
  return picked;
}
