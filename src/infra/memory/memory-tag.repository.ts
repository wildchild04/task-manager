import type { PageTag, TagRepository } from "~/domain/tags/tag.repository";

export class MemoryTagRepository implements TagRepository {
  private pages: ReadonlyMap<string, ReadonlySet<string>> = new Map();

  tagsOf(pageId: string): string[] {
    return [...(this.pages.get(pageId) ?? [])];
  }

  all(): PageTag[] {
    return [...this.pages].flatMap(([pageId, tags]) => [...tags].map((tag) => ({ pageId, tag })));
  }

  add(pageId: string, tag: string): void {
    this.pages = new Map(this.pages).set(pageId, new Set(this.pages.get(pageId)).add(tag));
  }

  remove(pageId: string, tag: string): void {
    this.pages = new Map(this.pages).set(pageId, new Set(this.tagsOf(pageId).filter((other) => other !== tag)));
  }

  clear(pageId: string): void {
    const pages = new Map(this.pages);
    pages.delete(pageId);
    this.pages = pages;
  }

  snapshot(): ReadonlyMap<string, ReadonlySet<string>> {
    return this.pages;
  }

  restore(snapshot: ReadonlyMap<string, ReadonlySet<string>>): void {
    this.pages = snapshot;
  }
}
