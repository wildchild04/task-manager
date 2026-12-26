import type { BlockRepository } from "./blocks/block.repository";
import type { CommentRepository } from "./comments/comment.repository";
import type { ProjectRepository } from "./projects/project.repository";
import type { SuggestionRepository } from "./suggestions/suggestion.repository";
import type { TagRepository } from "./tags/tag.repository";
import type { TaskRepository } from "./tasks/task.repository";
import type { TemplateRepository } from "./templates/template.repository";

/** Every repository, bound to the same store so they can share a transaction. */
export type Repositories = {
  blocks: BlockRepository;
  projects: ProjectRepository;
  tasks: TaskRepository;
  comments: CommentRepository;
  suggestions: SuggestionRepository;
  tags: TagRepository;
  templates: TemplateRepository;
};

/**
 * Runs work that spans several repositories atomically: if `work` throws,
 * nothing it wrote is kept. `work` must be synchronous.
 */
export interface UnitOfWork {
  /** The repositories, for reads outside a unit of work. */
  readonly repositories: Repositories;
  run<T>(work: (repositories: Repositories) => T): T;
}
