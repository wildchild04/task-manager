import type { Template } from "./types";

export interface TemplateRepository {
  get(id: string): Template | undefined;
  /** Every template, in no particular order. */
  list(): Template[];
  insert(template: Template): void;
  /** Replaces the stored template with the same ID. */
  update(template: Template): void;
  delete(id: string): void;
}
