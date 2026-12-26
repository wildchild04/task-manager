import type Database from "better-sqlite3";

import type { TemplateRepository } from "~/domain/templates/template.repository";
import type { Template } from "~/domain/templates/types";

const COLUMNS = `id, name, applies_to AS appliesTo, title_prefix AS titlePrefix, body_page_id AS bodyPageId,
  created_at AS createdAt, updated_at AS updatedAt`;

export class SqliteTemplateRepository implements TemplateRepository {
  private readonly statements;

  constructor(db: Database.Database) {
    this.statements = {
      get: db.prepare<[string], Template>(`SELECT ${COLUMNS} FROM templates WHERE id = ?`),
      list: db.prepare<[], Template>(`SELECT ${COLUMNS} FROM templates`),
      insert: db.prepare<Template>(
        `INSERT INTO templates (id, name, applies_to, title_prefix, body_page_id, created_at, updated_at)
         VALUES (@id, @name, @appliesTo, @titlePrefix, @bodyPageId, @createdAt, @updatedAt)`,
      ),
      update: db.prepare<Template>(
        `UPDATE templates SET name = @name, applies_to = @appliesTo, title_prefix = @titlePrefix, updated_at = @updatedAt
         WHERE id = @id`,
      ),
      delete: db.prepare("DELETE FROM templates WHERE id = ?"),
    };
  }

  get(id: string): Template | undefined {
    return this.statements.get.get(id);
  }

  list(): Template[] {
    return this.statements.list.all();
  }

  insert(template: Template): void {
    this.statements.insert.run(template);
  }

  update(template: Template): void {
    this.statements.update.run(template);
  }

  delete(id: string): void {
    this.statements.delete.run(id);
  }
}
