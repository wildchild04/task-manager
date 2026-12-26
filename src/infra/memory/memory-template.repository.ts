import type { TemplateRepository } from "~/domain/templates/template.repository";
import type { Template } from "~/domain/templates/types";

export class MemoryTemplateRepository implements TemplateRepository {
  private templates: ReadonlyMap<string, Template> = new Map();

  get(id: string): Template | undefined {
    return this.templates.get(id);
  }

  list(): Template[] {
    return [...this.templates.values()];
  }

  insert(template: Template): void {
    this.templates = new Map(this.templates).set(template.id, template);
  }

  update(template: Template): void {
    this.insert(template);
  }

  delete(id: string): void {
    const templates = new Map(this.templates);
    templates.delete(id);
    this.templates = templates;
  }

  snapshot(): ReadonlyMap<string, Template> {
    return this.templates;
  }

  restore(snapshot: ReadonlyMap<string, Template>): void {
    this.templates = snapshot;
  }
}
