/** The document kinds, as tags: a page has at most one. A task's description has its task's kind instead. */
export const KIND_TAGS = ["runbook", "how-to", "reference", "design", "decision", "investigation", "notes", "status"] as const;

export const TAG_MAX = 60;

export class TagError extends Error {
  constructor(
    readonly code: "validation" | "not_found",
    message: string,
  ) {
    super(message);
    this.name = "TagError";
  }
}

export const isKindTag = (tag: string): boolean => (KIND_TAGS as readonly string[]).includes(tag);

/** A tag as it's stored: trimmed, inner spaces collapsed, lower case. Throws when it can't be one. */
export function normalizeTag(value: string): string {
  const tag = value.trim().replace(/\s+/g, " ").toLowerCase();
  if (!tag) throw new TagError("validation", "A tag can't be empty");
  if (tag.length > TAG_MAX) throw new TagError("validation", `The tag "${tag.slice(0, 20)}…" is too long: at most ${TAG_MAX} characters`);
  if (tag.includes(",")) throw new TagError("validation", `The tag "${tag}" can't have a comma`);
  return tag;
}

/** The tag a project's title makes, or `undefined` when it doesn't make a valid one. */
export function projectTag(title: string): string | undefined {
  try {
    return normalizeTag(title);
  } catch {
    return undefined;
  }
}
