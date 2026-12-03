import { describe, expect, it } from "vitest";

import { decideFold, FOLDS, isFolded, newFoldMemory, UNFOLD_SLACK } from "./toolbar-fold";

/** A toolbar whose every step saves the given widths, settled the way the hook settles it. */
function settle(start: number, room: number, needAt: number[], memory = newFoldMemory()) {
  let level = start;
  for (let i = 0; i < 40; i++) {
    const next = decideFold(level, needAt[level], room, memory);
    if (next === level && memory.pending === null) return { level, memory };
    level = next;
  }
  throw new Error("never settled");
}

// Widths needed at each fold level, 0 to 7.
const NEED = [1400, 1250, 1180, 1150, 1050, 1010, 950, 900];

describe("toolbar folding", () => {
  it("folds just far enough to fit", () => {
    expect(settle(0, 1500, NEED).level).toBe(0);
    expect(settle(0, 1200, NEED).level).toBe(2);
    expect(settle(0, 960, NEED).level).toBe(6);
  });

  it("stops at the last step even if it still doesn't fit", () => {
    expect(settle(0, 600, NEED).level).toBe(FOLDS.length);
  });

  it("unfolds when the window widens, but only with room to spare", () => {
    const { memory } = settle(0, 960, NEED);
    // Exactly enough for level 5 isn't enough to go back to it.
    expect(settle(6, NEED[5], NEED, memory).level).toBe(6);
    expect(settle(6, NEED[5] + UNFOLD_SLACK, NEED, memory).level).toBe(5);
    expect(settle(6, 2000, NEED, memory).level).toBe(0);
  });

  it("settles at once when a step back turns out not to fit", () => {
    const memory = newFoldMemory();
    // Learned when the folder name was short...
    memory.saved[0] = 20;
    // ...but it's longer now, so level 0 needs 1400 while the room is 1300.
    const { level } = settle(1, 1300, NEED, memory);
    expect(level).toBe(1);
    expect(memory.saved[0]).toBe(150);
    // And stays put from then on.
    expect(decideFold(1, NEED[1], 1300, memory)).toBe(1);
  });

  it("waits for a step to show before measuring again", () => {
    const memory = newFoldMemory();
    expect(decideFold(0, 1400, 1300, memory)).toBe(1);
    // A check before level 1 is on screen still sees level 0's width.
    expect(decideFold(0, 1400, 1300, memory)).toBe(0);
    expect(memory.pending).not.toBeNull();
  });

  it("names each step", () => {
    expect(isFolded(0, "folder")).toBe(false);
    expect(isFolded(1, "folder")).toBe(true);
    expect(isFolded(1, "panels")).toBe(false);
    expect(isFolded(FOLDS.length, "filters")).toBe(true);
  });
});
