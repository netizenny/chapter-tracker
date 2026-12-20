import { markRead, undoRead } from './progress';
import type { Follow } from './types';

export type ReadAction =
  | { action: 'click'; position: number }
  | { action: 'set'; position: number | null }
  | { action: 'undo'; expect?: number };
type ReadState = Pick<Follow, 'last_read_position' | 'previous_read_position'>;

export function applyReadAction(follow: ReadState, a: ReadAction): ReadState {
  // Undo only reverses the click it belongs to; after a newer click it does nothing.
  if (a.action === 'undo') return a.expect === undefined || follow.last_read_position === a.expect ? undoRead(follow) : follow;
  if (a.position === null) return { last_read_position: null, previous_read_position: follow.last_read_position ?? -1 };
  return markRead(follow, a.position);
}

const isPos = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

export function parseReadAction(b: unknown): (ReadAction & { seriesId: string }) | null {
  if (!b || typeof b !== 'object') return null;
  const x = b as Record<string, unknown>;
  if (typeof x.seriesId !== 'string') return null;
  if (x.action === 'undo') return isPos(x.expect) ? { seriesId: x.seriesId, action: 'undo', expect: x.expect } : { seriesId: x.seriesId, action: 'undo' };
  if (x.action === 'click' && isPos(x.position)) return { seriesId: x.seriesId, action: 'click', position: x.position };
  if (x.action === 'set' && (x.position === null || isPos(x.position))) return { seriesId: x.seriesId, action: 'set', position: x.position as number | null };
  return null;
}
