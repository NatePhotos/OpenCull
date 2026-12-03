/**
 * How the toolbar keeps to one line: as the window narrows, things fold away
 * one at a time, least important first. Each step is undone, in reverse, as
 * soon as there is room for it again.
 */
export const FOLDS = [
  "folder", // the folder name hides; it stays in the Back button's tooltip
  "panels", // the four panel buttons become one Panels button
  "shortcuts", // Keyboard Shortcuts is left to its tab in Settings
  "ai", // the AI bar becomes the AI button's card
  "ship", // Ship shows just its icon
  "views", // Loupe, Scene, Grid, the grid size and Sort become one View button
  "filters", // the Filter bar becomes three small Flags, Stars and Colour buttons
] as const;

export type Fold = (typeof FOLDS)[number];

/** Whether `fold` has happened at this fold level. */
export function isFolded(level: number, fold: Fold): boolean {
  return FOLDS.indexOf(fold) < level;
}

/** How much room must be spare before a fold is undone, so it doesn't flick back and forth at the edge. */
export const UNFOLD_SLACK = 12;

/**
 * What the toolbar has learned while folding: how much each step saved,
 * measured when it was taken, and the step just taken, until its saving is
 * known.
 */
export interface FoldMemory {
  saved: (number | undefined)[];
  pending: { from: number; need: number } | null;
}

export function newFoldMemory(): FoldMemory {
  return { saved: [], pending: null };
}

/**
 * The fold level to show, given the level on screen, the width its contents
 * need and the room there is.
 *
 * Folding is measured: one more step whenever the contents don't fit.
 * Unfolding can't be measured before it happens, so it goes by what that
 * step saved when it was taken. If the step back turns out not to fit after
 * all, the next check folds it again and learns its real saving, so it
 * settles at once rather than going back and forth.
 */
export function decideFold(level: number, need: number, room: number, memory: FoldMemory): number {
  const pending = memory.pending;
  if (pending) {
    // The step just taken isn't on screen yet: wait for it.
    if (pending.from === level) return level;
    if (pending.from === level - 1) memory.saved[pending.from] = pending.need - need;
    memory.pending = null;
  }
  if (need > room + 0.5 && level < FOLDS.length) {
    memory.pending = { from: level, need };
    return level + 1;
  }
  if (level > 0) {
    const back = memory.saved[level - 1];
    if (back !== undefined && need + back <= room - UNFOLD_SLACK) return level - 1;
  }
  return level;
}
