import test from 'node:test';
import assert from 'node:assert/strict';
import { examples, expected, runExample } from '../scripts/demo.mjs';

for (const name of examples) {
  test(name + ' — результат опубликованного примера', () => {
    assert.deepEqual(runExample(name), expected(name));
  });
}

test('повтор после сохранения ключей не создаёт новых отзывов', () => {
  const { fresh } = runExample('review-inbox');
  const result = runExample('review-inbox', input => ({
    ...input, seen: [...input.seen, ...fresh.map(r => [r.source, r.id])],
  }));
  assert.deepEqual(result, { fresh: [], skipped: 4 });
});

test('пустая партия отзывов', () => {
  assert.deepEqual(runExample('review-inbox', () => ({ catalog: [], store: [], seen: [] })),
    { fresh: [], skipped: 0 });
});

for (const bad of [{ key: ' ', stars: 4 }, { key: 'x', stars: 6 }, { key: 'x', stars: '4' }]) {
  test('валидация входного отзыва ' + JSON.stringify(bad), () => {
    assert.throws(() => runExample('review-inbox', input => ({ ...input, catalog: [bad] })), /ID/);
  });
}

for (const [change, reason] of [
  [{ path: 'missing.js' }, 'файл отсутствует'],
  [{ line: 0 }, 'строка вне файла'],
  [{ line: 4 }, 'строка вне файла'],
  [{ line: 1.5 }, 'строка вне файла'],
  [{ quote: 'return true;' }, 'цитата отличается'],
]) {
  test('сверка основания ' + JSON.stringify(change), () => {
    const result = runExample('change-evidence', input => {
      Object.assign(input.proposals[0].ref, change);
      return input;
    });
    assert.equal(result.references.length, 0);
    assert.equal(result.needsReview[0].reason, reason);
  });
}
