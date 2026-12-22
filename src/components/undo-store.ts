// One page-level toast: Undo after a read change, or an error. Lives outside the cards so it survives the card
// re-rendering or moving to "Caught up" after the click, and keeps the label captured at click time.
export type Undo = { seriesId: string; label: string; position: number | null; pending: Promise<unknown> };

let current: Undo | null = null;
let error: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const undoStore = {
  get: () => current,
  getError: () => error,
  subscribe(l: () => void) {
    listeners.add(l);
    return () => { listeners.delete(l); };
  },
  show(u: Undo) { current = u; error = null; emit(); },
  /** Reports a failure. With `u`, only if no newer change has taken its place. */
  fail(text: string, u?: Undo) {
    if (u && current && current !== u) return;
    current = null; error = text; emit();
  },
  clear() { current = null; error = null; emit(); },
};
