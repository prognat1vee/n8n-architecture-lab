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

test('регистрация передаёт запрос водителя менеджеру', () => {
  const result = runExample('welcome-dialog', input => ({
    ...input, events: [input.events[0], { id: 'help', kind: 'operator' }],
  }));
  assert.equal(result.stage, 'manual-review');
  assert.deepEqual(result.actions, ['Спросить вид транспорта', 'Передать заявку менеджеру']);
});

test('реактивация учитывает уже обработанное событие из истории', () => {
  const result = runExample('return-dialog', input => ({
    ...input, snapshot: { state: 'handed-over', processed: ['event-A', 'event-B'] },
  }));
  assert.equal(result.state, 'handed-over');
  assert.deepEqual(result.history, Array(3).fill('Повтор события пропущен'));
});

test('неоднозначное совпадение не меняет ни одну сделку', () => {
  const result = runExample('candidate-intake', input => ({
    ...input, deals: [...input.deals, { ...input.deals[0], id: 'deal-B', notes: [] }],
  }));
  assert.equal(result.outcomes[0].result, 'Отложить сопоставление');
  assert.ok(result.deals.every(deal => deal.notes.length === 0));
});

test('ИФОТ останавливает подготовку отчёта при неизвестном сотруднике', () => {
  assert.throws(() => runExample('period-totals', input => ({ ...input, roster: [] })), /справочник/);
});
