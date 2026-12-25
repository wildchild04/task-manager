import { documentOrder, type EditorState, getBlock } from "./editor-state";
import { plain } from "./rich-text";

/** A heading of the page, for its table of contents. */
export type OutlineHeading = { id: string; text: string; level: 1 | 2 | 3 | 4 | 5 | 6 };

/** The element ID of a heading's block, for links to it. */
export const headingAnchor = (blockId: string): string => `toc-${blockId}`;

/** The page's headings in reading order, without those hidden in closed toggles or only proposed by a suggestion. */
export function headingsOf(state: EditorState, closed: ReadonlySet<string>): OutlineHeading[] {
  return documentOrder(state, closed).flatMap((id) => {
    const { type, content, props } = getBlock(state, id);
    if (type !== "heading") return [];
    const level = Math.min(6, Math.max(1, Number(props.level ?? 1))) as OutlineHeading["level"];
    return [{ id, text: plain(content).trim() || "Untitled heading", level }];
  });
}

/**
 * The section being read, as an index into `tops` (where each heading is on
 * screen, in order): the last heading above `line`, or the last of all once
 * the page is scrolled to its end. -1 before the first heading.
 */
export function currentHeading(tops: readonly number[], line: number, atEnd: boolean): number {
  return atEnd ? tops.length - 1 : tops.findLastIndex((top) => top <= line);
}
