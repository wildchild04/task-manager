import { copyOps } from "../blocks/copy";
import type { Batch } from "../blocks/types";
import type { ProtectionHook } from "../blocks/validate";
import type { Repositories, UnitOfWork } from "../unit-of-work";
import {
  type Template,
  TEMPLATE_NAME_MAX,
  TEMPLATE_OWNER_KIND,
  TEMPLATE_TARGETS,
  TemplateError,
  type TemplateTarget,
  TITLE_PREFIX_MAX,
} from "./types";

/** A template's body page can be edited through block batches but never deleted. */
export const templateProtection: ProtectionHook = ({ op, targetIsRoot }) =>
  op.op === "delete" && targetIsRoot ? "A template's body page cannot be deleted" : undefined;

const tidy = (text: string) => text.trim().replace(/\s+/g, " ");

/** The title with the prefix in front, unless it already starts with it (ignoring case). */
export function withPrefix(title: string, prefix: string | null): string {
  if (!prefix) return title;
  const rest = title.toLowerCase().startsWith(prefix.toLowerCase()) ? title.slice(prefix.length) : undefined;
  // The prefix "Bug" isn't at the start of "Buggy login".
  const midWord = rest !== undefined && /[\p{L}\p{N}]$/u.test(prefix) && /^[\p{L}\p{N}]/u.test(rest);
  return rest !== undefined && !midWord ? title : `${prefix} ${title}`;
}

export type AppliedTemplate = {
  title: string;
  /** Inserts the body's copy into the new page; to apply right after inserting that page, in the same batch. */
  ops: Batch;
  /** The last top-level block of the copy, for content that goes after it. */
  lastBlockId: string | null;
};

/** What a new task or page gets from a template. Without a template, just its title. */
export function applyTemplate(
  repos: Repositories,
  templateId: string | undefined,
  { target, title, pageId, newId }: { target: TemplateTarget; title: string; pageId: string; newId: () => string },
): AppliedTemplate {
  if (!templateId) return { title, ops: [], lastBlockId: null };
  const template = repos.templates.get(templateId);
  if (!template) throw new TemplateError("not_found", "This template no longer exists");
  if (template.appliesTo !== target) throw wrongTarget(template);
  const ops = copyOps(repos.blocks.loadTree(template.bodyPageId)?.children ?? [], pageId, newId);
  const last = ops.findLast((op) => op.op === "insert" && "parentId" in op && op.parentId === pageId);
  return { title: withPrefix(title, template.titlePrefix), ops, lastBlockId: last?.op === "insert" ? last.block.id : null };
}

export const wrongTarget = ({ name, appliesTo }: Template) =>
  new TemplateError("validation", `The template "${name}" applies to ${appliesTo === "page" ? "pages" : `${appliesTo} tasks`}`);

export type TemplateInput = { name: string; appliesTo: string; titlePrefix?: string | null };

export class TemplateService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly newId: () => string = () => crypto.randomUUID(),
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  /** The templates grouped by what they apply to (task kinds, then pages), each group by name. */
  list(appliesTo?: TemplateTarget): Template[] {
    const order = (template: Template) => TEMPLATE_TARGETS.indexOf(template.appliesTo);
    return this.uow.repositories.templates
      .list()
      .filter((template) => appliesTo === undefined || template.appliesTo === appliesTo)
      .sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name, "en", { sensitivity: "base", numeric: true }));
  }

  get(id: string): Template | undefined {
    return this.uow.repositories.templates.get(id);
  }

  /** Creates a template with an empty body. */
  create(id: string, input: TemplateInput): Template {
    return this.uow.run((repos) => {
      const at = this.now();
      const template = { id, ...this.checked(repos, id, input), bodyPageId: this.newId(), createdAt: at, updatedAt: at };
      repos.blocks.apply([
        { op: "insert", block: { id: template.bodyPageId, type: "page" }, owner: { kind: TEMPLATE_OWNER_KIND, id } },
      ]);
      repos.templates.insert(template);
      return template;
    });
  }

  /** Changes a template's name, what it applies to and its title prefix. Its body is edited as a page. */
  update(id: string, input: TemplateInput): Template {
    return this.uow.run((repos) => {
      const template = { ...this.existing(repos, id), ...this.checked(repos, id, input), updatedAt: this.now() };
      repos.templates.update(template);
      return template;
    });
  }

  /** Deletes a template and its body. What was created from it stays as it is. */
  delete(id: string): void {
    this.uow.run((repos) => {
      const template = this.existing(repos, id);
      repos.blocks.apply([{ op: "delete", id: template.bodyPageId }], { bypassProtectionFor: [TEMPLATE_OWNER_KIND] });
      repos.templates.delete(id);
    });
  }

  /** Creates a page after its place's existing ones, starting from a template if one is given. */
  createPage(input: {
    id: string;
    title: string;
    /** The page to put it in; a top-level workspace page when null. */
    parentId: string | null;
    templateId?: string;
    /** More content, given the block to put it after. */
    more?: (afterId: string | null) => Batch;
  }): void {
    const { id, parentId } = input;
    this.uow.run((repos) => {
      const { title, ops, lastBlockId } = applyTemplate(repos, input.templateId, {
        target: "page",
        title: input.title,
        pageId: id,
        newId: this.newId,
      });
      const siblings = repos.blocks.getChildren(parentId);
      repos.blocks.apply([
        { op: "insert", block: { id, type: "page", content: [{ text: title }] }, parentId, afterId: siblings.at(-1)?.id ?? null },
        ...ops,
        ...(input.more?.(lastBlockId) ?? []),
      ]);
    });
  }

  private existing(repos: Repositories, id: string): Template {
    const template = repos.templates.get(id);
    if (!template) throw new TemplateError("not_found", "This template no longer exists");
    return template;
  }

  private checked(repos: Repositories, id: string, input: TemplateInput): Pick<Template, "name" | "appliesTo" | "titlePrefix"> {
    const name = tidy(input.name);
    const titlePrefix = tidy(input.titlePrefix ?? "") || null;
    const appliesTo = TEMPLATE_TARGETS.find((target) => target === input.appliesTo);
    if (!name) throw new TemplateError("validation", "A template needs a name", "name");
    if (name.length > TEMPLATE_NAME_MAX) throw new TemplateError("validation", `Use at most ${TEMPLATE_NAME_MAX} characters`, "name");
    if (!appliesTo) throw new TemplateError("validation", "Choose what the template applies to", "appliesTo");
    if (titlePrefix && titlePrefix.length > TITLE_PREFIX_MAX) {
      throw new TemplateError("validation", `Use at most ${TITLE_PREFIX_MAX} characters`, "titlePrefix");
    }
    const taken = repos.templates
      .list()
      .some((other) => other.id !== id && other.appliesTo === appliesTo && other.name.toLowerCase() === name.toLowerCase());
    if (taken) throw new TemplateError("validation", "Another template for the same thing has this name", "name");
    return { name, appliesTo, titlePrefix };
  }
}
