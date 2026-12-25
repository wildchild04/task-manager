import type Database from "better-sqlite3";

import type { PageTag, TagRepository } from "~/domain/tags/tag.repository";

export class SqliteTagRepository implements TagRepository {
  private readonly statements;

  constructor(db: Database.Database) {
    this.statements = {
      tagsOf: db.prepare<[string], string>("SELECT tag FROM page_tags WHERE page_id = ?").pluck(),
      all: db.prepare<[], PageTag>("SELECT page_id AS pageId, tag FROM page_tags"),
      add: db.prepare("INSERT OR IGNORE INTO page_tags (page_id, tag, created_at) VALUES (?, ?, ?)"),
      remove: db.prepare("DELETE FROM page_tags WHERE page_id = ? AND tag = ?"),
      clear: db.prepare("DELETE FROM page_tags WHERE page_id = ?"),
    };
  }

  tagsOf(pageId: string): string[] {
    return this.statements.tagsOf.all(pageId) as string[];
  }

  all(): PageTag[] {
    return this.statements.all.all();
  }

  add(pageId: string, tag: string, at: string): void {
    this.statements.add.run(pageId, tag, at);
  }

  remove(pageId: string, tag: string): void {
    this.statements.remove.run(pageId, tag);
  }

  clear(pageId: string): void {
    this.statements.clear.run(pageId);
  }
}
