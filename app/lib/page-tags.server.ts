import type { AppServices } from "~/composition";
import { TagError } from "~/domain/tags/tags";
import { z } from "zod";

/** What the tag picker shows for a page. */
export type PageTagsView = {
  pageId: string;
  /** A task's kind, for its description page: shown first, and fixed. */
  kind?: string;
  tags: string[];
  /** The tags to offer, without the page's own. */
  suggestions: string[];
};

/** A page's tags, or `null` for one that can't have any (a library's hidden root). */
export function pageTagsView(services: AppServices, pageId: string): PageTagsView | null {
  const { tags } = services;
  if (!tags.taggable(pageId)) return null;
  const kind = tags.taskKindOf(pageId);
  return { pageId, ...(kind ? { kind } : {}), tags: tags.tagsOf(pageId), suggestions: tags.suggestionsFor(pageId) };
}

export type PageTagsResult = { ok: true; tags: string[] } | { ok: false; message: string };

const changeSchema = z.object({
  pageId: z.string(),
  add: z.array(z.string()).optional(),
  remove: z.array(z.string()).optional(),
});

/** Adds and removes tags as the picker asks. Nothing changes when it's refused. */
export function changePageTags(services: AppServices, body: unknown): PageTagsResult {
  const parsed = changeSchema.safeParse(body);
  if (!parsed.success) return { ok: false, message: "The tags couldn't be read" };
  const { pageId, ...change } = parsed.data;
  try {
    return { ok: true, tags: services.tags.change(pageId, change) };
  } catch (error) {
    if (error instanceof TagError) return { ok: false, message: error.message };
    throw error;
  }
}
