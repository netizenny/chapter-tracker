import { expect, test } from 'vitest';
import { applyReadAction, parseReadAction } from '@/lib/read';

const start = { last_read_position: 40, previous_read_position: null };

test('click then undo returns to the original position', () => {
  const clicked = applyReadAction(start, { action: 'click', position: 45 });
  expect(clicked).toEqual({ last_read_position: 45, previous_read_position: 40 });
  expect(applyReadAction(clicked, { action: 'undo' })).toEqual(start);
});

test('undo with nothing to undo is unchanged', () => {
  expect(applyReadAction(start, { action: 'undo' })).toEqual(start);
});

test('set moves the position and is undoable; null means nothing read', () => {
  const s = applyReadAction(start, { action: 'set', position: null });
  expect(s).toEqual({ last_read_position: null, previous_read_position: 40 });
  expect(applyReadAction(s, { action: 'undo' })).toEqual(start);
});

test('parseReadAction validates input', () => {
  expect(parseReadAction({ seriesId: 's', action: 'click', position: 3 })).toEqual({ seriesId: 's', action: 'click', position: 3 });
  expect(parseReadAction({ seriesId: 's', action: 'undo' })).toEqual({ seriesId: 's', action: 'undo' });
  expect(parseReadAction({ seriesId: 's', action: 'set', position: null })).toEqual({ seriesId: 's', action: 'set', position: null });
  expect(parseReadAction({ seriesId: 's', action: 'click', position: -1 })).toBeNull();
  expect(parseReadAction({ seriesId: 's', action: 'click', position: 1.5 })).toBeNull();
  expect(parseReadAction({ seriesId: 's', action: 'click' })).toBeNull();
  expect(parseReadAction({ action: 'undo' })).toBeNull();
  expect(parseReadAction({ seriesId: 's', action: 'delete' })).toBeNull();
});

test('undo only applies when the position is still the clicked one', () => {
  const clicked = { last_read_position: 45, previous_read_position: 40 };
  expect(applyReadAction(clicked, { action: 'undo', expect: 45 })).toEqual({ last_read_position: 40, previous_read_position: null });
  const newer = { last_read_position: 46, previous_read_position: 45 };
  expect(applyReadAction(newer, { action: 'undo', expect: 45 })).toEqual(newer);
  expect(parseReadAction({ seriesId: 's', action: 'undo', expect: 45 })).toEqual({ seriesId: 's', action: 'undo', expect: 45 });
});
