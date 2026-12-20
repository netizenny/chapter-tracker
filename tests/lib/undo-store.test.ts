import { expect, test, vi } from 'vitest';
import { undoStore } from '@/components/undo-store';

test('undo state lives outside the card and keeps the label captured at click time', () => {
  const fn = vi.fn();
  const off = undoStore.subscribe(fn);
  undoStore.show({ seriesId: 's', label: 'Chapter 45', position: 45, pending: Promise.resolve() });
  expect(undoStore.get()).toMatchObject({ label: 'Chapter 45', position: 45 });
  expect(fn).toHaveBeenCalledTimes(1);
  undoStore.clear();
  expect(undoStore.get()).toBeNull();
  off();
});

test('a newer click replaces the older undo', () => {
  undoStore.show({ seriesId: 's', label: 'Chapter 45', position: 45, pending: Promise.resolve() });
  undoStore.show({ seriesId: 's', label: 'Chapter 46', position: 46, pending: Promise.resolve() });
  expect(undoStore.get()?.position).toBe(46);
});
