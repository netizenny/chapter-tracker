import { expect, test } from 'vitest';
import { lastReadChapter, markRead, nextUnread, undoRead, unreadCount } from '@/lib/progress';

const ch = (p: number, removed = false) => ({ position: p, removed });

test('unread counts entries after last read', () =>
  expect(unreadCount([ch(1), ch(2), ch(3), ch(4)], 2)).toBe(2));
test('null last read = all unread', () => expect(unreadCount([ch(1), ch(2)], null)).toBe(2));
test('removed chapters are not counted', () =>
  expect(unreadCount([ch(1), ch(2, true), ch(3)], 1)).toBe(1));
test('last-read chapter removed keeps position, no negative', () =>
  expect(unreadCount([ch(1), ch(2, true), ch(3)], 2)).toBe(1));
test('markRead stores previous', () =>
  expect(markRead({ last_read_position: 40, previous_read_position: 38 }, 45))
    .toEqual({ last_read_position: 45, previous_read_position: 40 }));
test('markRead on an older chapter moves position back', () =>
  expect(markRead({ last_read_position: 45, previous_read_position: null }, 10))
    .toEqual({ last_read_position: 10, previous_read_position: 45 }));
test('undo twice is a no-op the second time', () => {
  const once = undoRead({ last_read_position: 45, previous_read_position: 40 });
  expect(once).toEqual({ last_read_position: 40, previous_read_position: null });
  expect(undoRead(once)).toEqual(once);
});
test('nextUnread skips removed', () =>
  expect(nextUnread([ch(1), ch(2, true), ch(3)], 1)?.position).toBe(3));
test('nextUnread returns null when caught up', () =>
  expect(nextUnread([ch(1), ch(2)], 2)).toBeNull());
test('undo after the first-ever click restores "nothing read"', () => {
  const clicked = markRead({ last_read_position: null, previous_read_position: null }, 5);
  const undone = undoRead(clicked);
  expect(unreadCount([ch(0), ch(1)], undone.last_read_position)).toBe(2);
});
test('last-read chapter: nothing read, first entry, exact, and removed', () => {
  const list = [ch(3), ch(1), ch(0)]; // newest first; 2 was removed from the site
  expect(lastReadChapter(list, null)).toBeUndefined();
  expect(lastReadChapter(list, -1)).toBeUndefined();
  expect(lastReadChapter(list, 0)).toEqual(ch(0));
  expect(lastReadChapter(list, 3)).toEqual(ch(3));
  expect(lastReadChapter(list, 2)).toEqual(ch(1));
});
