export type PageTag = { pageId: string; tag: string };

/** Which page has which tags. Tags come normalised, and in no particular order. */
export interface TagRepository {
  tagsOf(pageId: string): string[];
  all(): PageTag[];
  /** Adding a tag the page already has changes nothing. */
  add(pageId: string, tag: string, at: string): void;
  remove(pageId: string, tag: string): void;
  /** Drops every tag of a page. */
  clear(pageId: string): void;
}
