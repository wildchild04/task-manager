import { plainText } from "../blocks/text";
import type { Batch } from "../blocks/types";
import { PROJECT_OWNER_KIND } from "../projects/types";
import { recordOnPage } from "../tasks/task-events";
import type { Actor, TaskKind } from "../tasks/types";
import { HUMAN, TASK_OWNER_KIND } from "../tasks/types";
import type { Repositories, UnitOfWork } from "../unit-of-work";
import { TEMPLATE_OWNER_KIND } from "../templates/types";
import { isKindTag, KIND_TAGS, normalizeTag, projectTag, TagError } from "./tags";

export type TagChange = { add?: readonly string[]; remove?: readonly string[] };

const titleOf = (repos: Repositories, projectId: string): string => {
  const project = repos.projects.get(projectId);
  const home = project && repos.blocks.getBlock(project.homePageId);
  return home ? plainText(home.content) : "";
};

/** Tags a page just created in a project with the project's name. Must run inside a unit of work. */
export function tagNewPage(repos: Repositories, pageId: string, projectId: string, at: string): void {
  const tag = projectTag(titleOf(repos, projectId));
  if (tag) repos.tags.add(pageId, tag, at);
}

/** Replaces the old project's tag by the new one's on a page that moved. Must run inside a unit of work. */
export function retagMovedPage(repos: Repositories, pageId: string, fromProjectId: string, toProjectId: string, at: string): void {
  const old = projectTag(titleOf(repos, fromProjectId));
  // A page whose project tag was taken off stays without one.
  if (!old || !repos.tags.tagsOf(pageId).includes(old)) return;
  repos.tags.remove(pageId, old);
  tagNewPage(repos, pageId, toProjectId, at);
}

export class TagService {
  constructor(
    private readonly uow: UnitOfWork,
    /** The project a page belongs to, through its root's owner. */
    private readonly projectOf: (pageId: string) => string | undefined,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  /** The page's tags, alphabetically. */
  tagsOf(pageId: string): string[] {
    return this.uow.repositories.tags.tagsOf(pageId).sort();
  }

  /** Every tagged page's tags, alphabetically, by page ID. */
  byPage(): Map<string, string[]> {
    const pages = new Map<string, string[]>();
    for (const { pageId, tag } of this.uow.repositories.tags.all()) {
      const tags = pages.get(pageId);
      if (tags) tags.push(tag);
      else pages.set(pageId, [tag]);
    }
    for (const tags of pages.values()) tags.sort();
    return pages;
  }

  /** The kind of the task whose description a page is: its kind, instead of a kind tag. */
  taskKindOf(pageId: string): TaskKind | undefined {
    const owner = this.uow.repositories.blocks.getBlock(pageId)?.owner;
    return owner?.kind === TASK_OWNER_KIND ? this.uow.repositories.tasks.get(owner.id)?.kind : undefined;
  }

  /** Whether a block is a page people open: not a block of content, a comment, a template's body or a library's hidden root. */
  taggable(pageId: string): boolean {
    const { blocks, projects } = this.uow.repositories;
    const page = blocks.getBlock(pageId);
    if (page?.type !== "page" || page.owner?.kind === TEMPLATE_OWNER_KIND) return false;
    return page.owner?.kind !== PROJECT_OWNER_KIND || projects.get(page.owner.id)?.homePageId === pageId;
  }

  /** Removes, then adds, tags of a page. All or nothing; returns the page's tags afterwards. */
  change(pageId: string, { add = [], remove = [] }: TagChange, actor: Actor = HUMAN): string[] {
    if (!this.taggable(pageId)) throw new TagError("not_found", "This page no longer exists");
    const added = add.map(normalizeTag);
    const removed = remove.map(normalizeTag);
    const taskKind = this.taskKindOf(pageId);
    const refused = taskKind && added.find(isKindTag);
    if (refused) throw new TagError("validation", `"${refused}" is a kind of document, and this page's kind is its task's: ${taskKind}`);
    const at = this.now();
    this.uow.run((repos) => {
      const { tags } = repos;
      const before = tags.tagsOf(pageId);
      for (const tag of removed) tags.remove(pageId, tag);
      for (const tag of added) {
        // A page has one kind: a new one replaces the last.
        if (isKindTag(tag)) for (const other of tags.tagsOf(pageId)) if (other !== tag && isKindTag(other)) tags.remove(pageId, other);
        tags.add(pageId, tag, at);
      }
      const after = tags.tagsOf(pageId);
      const changes = [
        ["added", after.filter((tag) => !before.includes(tag))],
        ["removed", before.filter((tag) => !after.includes(tag))],
      ] as const;
      const detail = changes.flatMap(([verb, changed]) => (changed.length ? `${verb} ${changed.join(", ")}` : [])).join("; ");
      if (detail) recordOnPage(repos, pageId, { type: "tags_changed", actor, detail }, at);
    });
    return this.tagsOf(pageId);
  }

  /**
   * The tags to offer for a page, without its own: the kinds (not for a task's
   * description), then the projects' names and every tag in use, alphabetically.
   */
  suggestionsFor(pageId: string): string[] {
    const repos = this.uow.repositories;
    const own = new Set(this.tagsOf(pageId));
    const kinds: readonly string[] = this.taskKindOf(pageId) ? [] : KIND_TAGS;
    const names = repos.projects.list().flatMap((project) => projectTag(titleOf(repos, project.id)) ?? []);
    const topics = new Set([...names, ...repos.tags.all().map(({ tag }) => tag)].filter((tag) => !isKindTag(tag)));
    return [...kinds, ...[...topics].sort()].filter((tag) => !own.has(tag));
  }

  /**
   * After a block batch, in the same unit of work: pages created inside a
   * project get its name as a tag, and deleted pages lose their tags. (Tasks
   * and projects tag their own pages, whose owners don't exist yet here.)
   */
  afterBatch(repos: Repositories, batch: Batch): void {
    for (const op of batch) {
      if (op.op !== "insert" || op.block.type !== "page" || !("parentId" in op) || !op.parentId || !repos.blocks.getBlock(op.block.id)) continue;
      const projectId = this.projectOf(op.block.id);
      if (projectId) tagNewPage(repos, op.block.id, projectId, this.now());
    }
    if (!batch.some((op) => op.op === "delete")) return;
    for (const pageId of new Set(repos.tags.all().map((entry) => entry.pageId))) if (!repos.blocks.getBlock(pageId)) repos.tags.clear(pageId);
  }
}
