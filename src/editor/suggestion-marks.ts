import { documentOrder, type EditorState, getBlock } from "./editor-state";
import type { OutlineHeading } from "./outline";

/** The page's suggestions in reading order, those inside closed toggles included. */
export function suggestionOrder(state: EditorState): string[] {
  return documentOrder(state).filter((id) => getBlock(state, id).type === "suggestion");
}

/** The block a suggestion is about: what it would replace or delete, or itself when it only adds. */
export function suggestionAnchor(state: EditorState, id: string): string {
  const { targetId } = getBlock(state, id).props;
  return typeof targetId === "string" && state.blocks[targetId] ? targetId : id;
}

/** How many suggestions each section has: those after its heading and before the next listed one. */
export function countBySection(state: EditorState, headings: readonly OutlineHeading[]): ReadonlyMap<string, number> {
  const listed = new Set(headings.map(({ id }) => id));
  const counts = new Map<string, number>();
  let section: string | null = null;
  for (const id of documentOrder(state)) {
    if (listed.has(id)) section = id;
    else if (section && getBlock(state, id).type === "suggestion") counts.set(section, (counts.get(section) ?? 0) + 1);
  }
  return counts;
}

/**
 * The next (or previous) suggestion from where the page is scrolled to, as an
 * index into `tops` (where each is on screen, in order), wrapping around.
 * `line` is where going to a suggestion leaves it.
 */
export function stepFrom(tops: readonly number[], line: number, direction: 1 | -1): number {
  // Scrolling lands on whole pixels, a little off the line.
  const found = direction === 1 ? tops.findIndex((top) => top > line + 2) : tops.findLastIndex((top) => top < line - 2);
  return found >= 0 ? found : direction === 1 ? 0 : tops.length - 1;
}

export const suggestionCount = (count: number): string => (count === 1 ? "1 suggestion" : `${count} suggestions`);
