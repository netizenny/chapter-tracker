// One page-level Undo toast. Lives outside the cards so it survives the card re-rendering or
// moving to "Caught up" after the click, and keeps the label captured at click time.
export type Undo = { seriesId: string; label: string; position: number; pending: Promise<unknown> };

let current: Undo | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const undoStore = {
  get: () => current,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => { listeners.delete(l); };
  },
  show(u: Undo) { current = u; emit(); },
  clear() { current = null; emit(); },
};
