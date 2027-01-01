import type { Chapter, Follow } from './types';

type Pos = Pick<Chapter, 'position' | 'removed'>;
type ReadState = Pick<Follow, 'last_read_position' | 'previous_read_position'>;

const isUnread = (c: Pos, last: number | null) => !c.removed && (last === null || c.position > last);

// Counts list entries, never chapter numbers: 12.5, side stories and season resets all count as one entry.
export function unreadCount(chapters: Pos[], lastReadPosition: number | null): number {
  return chapters.filter((c) => isUnread(c, lastReadPosition)).length;
}

export function nextUnread<T extends Pos>(chapters: T[], lastReadPosition: number | null): T | null {
  return chapters
    .filter((c) => isUnread(c, lastReadPosition))
    .reduce<T | null>((min, c) => (min === null || c.position < min.position ? c : min), null);
}

// The newest listed chapter at or before the position: the saved one may have been removed since. -1 and null mean nothing read.
export function lastReadChapter<T extends { position: number }>(newestFirst: T[], lastReadPosition: number | null): T | undefined {
  return newestFirst.find((c) => c.position <= (lastReadPosition ?? -1));
}

// Clicking a chapter marks it and everything before it read, even if that moves the position back.
// previous = -1 means "nothing read" (positions are 0-based), so null can mean "no undo available".
export function markRead(follow: ReadState, clickedPosition: number) {
  return { last_read_position: clickedPosition, previous_read_position: follow.last_read_position ?? -1 };
}

// One level of undo; a second undo changes nothing.
export function undoRead(follow: ReadState): ReadState {
  if (follow.previous_read_position === null) return follow;
  return { last_read_position: follow.previous_read_position, previous_read_position: null };
}
