import { z } from "zod";

import type { AppServices } from "~/composition";
import {
  fromMarkdown,
  MARKDOWN_GUIDE,
  type MarkdownReader,
  type MarkdownWriter,
  SUGGESTION_TAG,
  toMarkdown,
} from "~/domain/blocks/markdown";
import { plainText } from "~/domain/blocks/text";
import type { Batch, ImageProps, TreeNode } from "~/domain/blocks/types";
import { imageSize } from "~/domain/content/content.repository";
import { type Schedule, urgencySchema } from "~/domain/chores/schedule";
import type { Comment, CommentKind } from "~/domain/comments/types";
import { SuggestionError } from "~/domain/suggestions/errors";
import { isEndingTransition } from "~/domain/suggestions/suggested-actions";
import { holdsChildren, NOTE_MAX, type SuggestionView } from "~/domain/suggestions/suggestion.service";
import type { ActionPayload } from "~/domain/suggestions/types";
import { normalizeTag, TagError } from "~/domain/tags/tags";
import { TaskError } from "~/domain/tasks/errors";
import { kinds } from "~/domain/tasks/kinds";
import { wrongTarget } from "~/domain/templates/template.service";
import { TEMPLATE_TARGETS, TemplateError, type TemplateTarget } from "~/domain/templates/types";
import { TASK_KINDS, TASK_OWNER_KIND, type Actor, type TaskSummary } from "~/domain/tasks/types";

import { allPages, matchingTag } from "../page-search.server";
import { historyEntries } from "../task-history.server";
import { AgentError, cut, limitSchema, maxCharsSchema, offsetSchema, pageOf, parse, resolveId, short } from "./support.server";

/** An agent acting through the API. */
export type AgentActor = Extract<Actor, { kind: "agent" }>;

// ----- Lookups -----

const allTasks = (services: AppServices): TaskSummary[] => services.projects.list().flatMap((p) => services.tasks.list(p.id));

function findTask(services: AppServices, id: string): TaskSummary {
  return services.tasks.get(
    resolveId(
      id,
      allTasks(services).map((t) => t.id),
      "task",
    ),
  )!;
}

/** The agent holding a work task: whoever started it, while it's in progress. Humans don't hold tasks. */
function holder(services: AppServices, task: TaskSummary): string | undefined {
  return services.tasks.holder(task.id);
}

/** Refuses changes to a work task held by another agent. */
function checkHeld(services: AppServices, task: TaskSummary, actor: AgentActor) {
  const heldBy = holder(services, task);
  if (heldBy && heldBy !== actor.name) throw new AgentError(409, "claimed", `This task is held by ${heldBy}`);
}

/** Refuses changes to anything but work tasks. */
function checkWork(task: TaskSummary) {
  if (task.kind !== "work") throw new AgentError(403, "forbidden", `Agents can only change work tasks; this is ${task.kind === "exploration" ? "an" : "a"} ${task.kind}`);
}

const toAgentError = (error: unknown): never => {
  if (error instanceof TaskError) {
    if (error.code === "invalid_transition") throw new AgentError(409, "invalid_transition", error.message);
    if (error.code === "not_found") throw new AgentError(404, "not_found", error.message);
    throw new AgentError(422, "validation", error.message);
  }
  throw error;
};

const toTemplateRefusal = (error: unknown): never => {
  if (error instanceof TemplateError) throw new AgentError(error.code === "not_found" ? 404 : 422, error.code, error.message);
  throw error;
};

const toTagRefusal = (error: unknown): never => {
  if (error instanceof TagError) throw new AgentError(error.code === "not_found" ? 404 : 422, error.code, error.message);
  throw error;
};

/** A tag an agent gave, as it's stored. */
function asTag(value: string): string {
  try {
    return normalizeTag(value);
  } catch (error) {
    return toTagRefusal(error);
  }
}

// ----- Markdown -----

/** Where a page's content lives, as agents name it: a task (its description) or a page. */
function placeOf(services: AppServices, pageId: string): string {
  const owner = services.blocks.getBlock(pageId)?.owner;
  return owner?.kind === TASK_OWNER_KIND ? `task:${short(owner.id)}` : `page:${short(pageId)}`;
}

function reader(services: AppServices, anchors = false): MarkdownReader {
  return {
    ...(anchors ? { anchor: short } : {}),
    suggestion: (id) => {
      const suggestion = services.suggestions.get(id);
      return suggestion
        ? {
            id: short(suggestion.id),
            by: suggestion.author,
            action: suggestion.action,
            target: suggestion.targetId ? short(suggestion.targetId) : undefined,
            status: suggestion.state,
            note: suggestion.note ?? undefined,
          }
        : null;
    },
    mentionTarget: (pageId) => {
      const page = services.blocks.getBlock(pageId);
      if (page?.type !== "page") return null;
      const title = plainText(page.content) || "Untitled";
      return page.owner?.kind === TASK_OWNER_KIND
        ? { kind: "task", id: short(page.owner.id), title }
        : { kind: "page", id: short(page.id), title };
    },
    referenceTarget: (targetId) => {
      const target = services.blocks.getBlock(targetId);
      if (!target) return null;
      if (target.type === "page") return { kind: "page", id: short(target.id), title: plainText(target.content) || "Untitled" };
      return { kind: "block", text: plainText(target.content) };
    },
    appLink: (href) => {
      const app = /^\/(pages|tasks)\/([^/?#]+)$/.exec(href);
      return app ? `${app[1] === "pages" ? "page" : "task"}:${short(app[2]!)}` : undefined;
    },
    pageId: short,
    contentUrl: (id) => services.content.url(id),
  };
}

function writer(services: AppServices): MarkdownWriter {
  return {
    findTarget: (kind, id) => {
      try {
        if (kind === "task") {
          const task = findTask(services, id);
          return { pageId: task.bodyPageId, href: `/tasks/${task.id}`, title: task.title };
        }
        const pageId = findPage(services, id);
        const page = allPages(services).find((page) => page.id === pageId)!;
        return { pageId, href: page.href, title: page.title };
      } catch {
        return null;
      }
    },
    newId: () => crypto.randomUUID(),
  };
}

const markdownOf = (services: AppServices, tree: TreeNode | undefined, anchors = false) =>
  toMarkdown(tree?.children ?? [], reader(services, anchors));

/** How agents' Markdown is read and written, for tools that convert content as agents see it. */
export const agentMarkdown = (services: AppServices) => ({ reader: reader(services), writer: writer(services) });

/**
 * Markdown an agent wrote, as blocks, with what it held that isn't supported
 * (kept as text). Suggestions are read, never written as Markdown.
 */
function blocksOf(services: AppServices, markdown: string) {
  if (SUGGESTION_TAG.test(markdown))
    throw new AgentError(422, "validation", "Suggestions can't be written as Markdown; use `suggest`");
  const warnings: string[] = [];
  return { blocks: fromMarkdown(markdown, writer(services), warnings), warnings };
}

/** A write's answer with its warnings, only when there are any. */
const withWarnings = <T extends object>(answer: T, warnings: readonly string[]) =>
  warnings.length > 0 ? { ...answer, warnings: [...warnings] } : answer;

/** The Markdown agents may write, and what isn't supported. */
export function markdownGuide() {
  return MARKDOWN_GUIDE;
}

// ----- Reads -----

export function listProjects(services: AppServices) {
  return { projects: services.projects.list().map((p) => ({ id: short(p.id), fullId: p.id, title: p.title })) };
}

/** Creates a project, with its home page and library, as the app's form does. */
export function createProject(services: AppServices, input: unknown) {
  const title = parse(z.object({ title: z.string() }), input).title.trim();
  if (!title) throw new AgentError(422, "validation", "A project needs a title");
  const project = services.projects.create({ id: crypto.randomUUID(), title });
  return { ok: true as const, id: short(project.id) };
}

const tasksQuery = z.object({
  project: z.string().optional(),
  kind: z.enum(TASK_KINDS).optional(),
  state: z.string().optional(),
  query: z.string().optional(),
  limit: limitSchema(10),
  cursor: z.string().optional(),
});

export function listTasks(services: AppServices, input: unknown) {
  const q = parse(tasksQuery, input);
  const projectId = q.project
    ? resolveId(
        q.project,
        services.projects.list().map((p) => p.id),
        "project",
      )
    : undefined;
  const needle = q.query?.toLowerCase();
  const tasks = (projectId ? services.tasks.list(projectId) : allTasks(services))
    .filter(
      (t) =>
        (!q.kind || t.kind === q.kind) &&
        (!q.state || t.state === q.state) &&
        (!needle || t.title.toLowerCase().includes(needle)),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
  const page = pageOf(tasks, (t) => t.id, q.limit, q.cursor);
  return {
    tasks: page.items.map((t) => ({ id: short(t.id), fullId: t.id, kind: t.kind, state: t.state, title: t.title })),
    more: page.more,
    ...(page.cursor ? { cursor: page.cursor } : {}),
  };
}

/** The transitions this agent may apply to the task now: any its kind allows from its state, unless another agent holds it. */
/**
 * The ending transitions, which agents only suggest: cancelling work, tombstoning an idea. A chore's
 * `cancel` is one only with scope `series`, so it stays listed for skipping one occurrence.
 */
function agentsOnlySuggest(task: TaskSummary, name: string, scope?: string): boolean {
  return task.kind === "chore" ? isEndingTransition("chore", name, scope) : isEndingTransition(task.kind, name);
}

function allowedTransitions(services: AppServices, task: TaskSummary, actor: AgentActor): string[] {
  const heldBy = holder(services, task);
  if (heldBy && heldBy !== actor.name) return [];
  const transitions = Object.entries(kinds[task.kind].transitions)
    .filter(([name, transition]) => transition.from.includes(task.state) && !agentsOnlySuggest(task, name))
    .map(([name]) => name);
  return task.kind === "work" && task.state === "in_progress" && !heldBy ? ["start", ...transitions] : transitions;
}

export function getTask(services: AppServices, actor: AgentActor, id: string) {
  const task = findTask(services, id);
  const heldBy = holder(services, task);
  return {
    id: short(task.id),
    fullId: task.id,
    kind: task.kind,
    state: task.state,
    title: task.title,
    project: short(task.projectId),
    projectFullId: task.projectId,
    ...(heldBy ? { heldBy } : {}),
    transitions: allowedTransitions(services, task, actor),
    counts: {
      comments: services.comments.list(task.id).length,
      references: services.tasks.relations(task.id, "references").length,
      ...(task.kind === "exploration" ? { findings: services.comments.list(task.id, "finding").length } : {}),
    },
  };
}

const flag = z.union([z.boolean(), z.enum(["true", "false"]).transform((v) => v === "true")]).default(false);
const textQuery = (fallback: number) => z.object({ maxChars: maxCharsSchema(fallback), offset: offsetSchema, anchors: flag });

export function readDescription(services: AppServices, id: string, input: unknown) {
  const q = parse(textQuery(2000), input);
  const pageId = findTask(services, id).bodyPageId;
  const tree = services.blocks.loadTree(pageId);
  return withAssets({ tags: services.tags.tagsOf(pageId), ...cut(markdownOf(services, tree, q.anchors), q.maxChars, q.offset) }, tree);
}

// ----- Images -----

/**
 * The uploaded images a page's content uses, in document order and each once
 * (pending suggestions' blocks included; nested pages aren't part of it).
 */
function assetsOf(tree: TreeNode | undefined): { id: string; alt: string }[] {
  const found = new Map<string, string>();
  const visit = (nodes: readonly TreeNode[] | null) => {
    for (const node of nodes ?? []) {
      const props = node.block.props as Partial<ImageProps> & { contentId?: string };
      if (node.block.type === "image" && props.contentId && !found.has(props.contentId))
        found.set(props.contentId, props.alt ?? "");
      visit(node.children);
    }
  };
  visit(tree?.children ?? null);
  return [...found].map(([id, alt]) => ({ id, alt }));
}

/** A read's answer with the page's `assets`, only when it has any. */
function withAssets<T extends object>(answer: T, tree: TreeNode | undefined) {
  const assets = assetsOf(tree);
  return assets.length > 0 ? { ...answer, assets } : answer;
}

/**
 * One uploaded image the page's content uses, with its bytes in base64. Only
 * those images are answered (never another page's or an external URL), and
 * storage isn't touched for anything else.
 */
async function assetOf(services: AppServices, tree: TreeNode | undefined, asset: string) {
  if (!assetsOf(tree).some((a) => a.id === asset)) throw new AgentError(404, "not_found", `No uploaded image "${asset}" here`);
  const item = await services.content.get(asset);
  if (!item) throw new AgentError(404, "missing", `The image "${asset}" is no longer stored`);
  const size = imageSize(item.bytes, item.type);
  return { id: item.id, type: item.type, size: item.size, ...size, data: Buffer.from(item.bytes).toString("base64") };
}

export function readTaskAsset(services: AppServices, id: string, asset: string) {
  return assetOf(services, services.blocks.loadTree(findTask(services, id).bodyPageId), asset);
}

export function readPageAsset(services: AppServices, id: string, asset: string) {
  return assetOf(services, services.blocks.loadTree(findPage(services, id)), asset);
}

/** Resolves an ordinary page or a project ID standing in for its home page. */
const findPage = (services: AppServices, id: string) => {
  const projects = services.projects.list();
  const resolved = resolveId(
    id,
    [...allPages(services).map((page) => page.id), ...projects.map((project) => project.id)],
    "page",
  );
  return projects.find((project) => project.id === resolved)?.homePageId ?? resolved;
};

const commentsQuery = z.object({ limit: limitSchema(5), cursor: z.string().optional(), maxChars: maxCharsSchema(1000) });

/** A task's comments or findings, newest first, paged. */
function listRecords(services: AppServices, id: string, input: unknown, kind: CommentKind) {
  const q = parse(commentsQuery, input);
  const task = findTask(services, id);
  const records = services.comments
    .list(task.id, kind)
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
  const page = pageOf(records, (c) => c.id, q.limit, q.cursor);
  return {
    items: page.items.map((c) => ({
      id: short(c.id),
      author: c.author.kind === "agent" ? c.author.name : "human",
      at: c.createdAt,
      ...(c.editedAt ? { editedAt: c.editedAt } : {}),
      markdown: cut(markdownOf(services, services.comments.body(c.id)), q.maxChars).markdown,
    })),
    more: page.more,
    ...(page.cursor ? { cursor: page.cursor } : {}),
  };
}

export function listComments(services: AppServices, id: string, input: unknown) {
  const { items, ...rest } = listRecords(services, id, input, "comment");
  return { comments: items, ...rest };
}

export function listFindings(services: AppServices, id: string, input: unknown) {
  const { items, ...rest } = listRecords(services, id, input, "finding");
  return { findings: items, ...rest };
}

/** Everything recorded about a task, newest first. */
export function listHistory(services: AppServices, id: string, input: unknown) {
  const q = parse(z.object({ limit: limitSchema(10), cursor: z.string().optional() }), input);
  const { items, ...rest } = pageOf(historyEntries(services, findTask(services, id)), (entry) => entry.id, q.limit, q.cursor);
  return {
    entries: items.map(({ actor, ...entry }) => ({
      ...entry,
      id: short(entry.id),
      ...(actor ? { actor: actor.kind === "human" ? "human" : actor.name } : {}),
    })),
    ...rest,
  };
}

export function listReferences(services: AppServices, id: string, input: unknown) {
  const q = parse(z.object({ limit: limitSchema(10), cursor: z.string().optional() }), input);
  const task = findTask(services, id);
  const { items, ...rest } = pageOf(services.tasks.relations(task.id, "references"), (r) => r.to.id, q.limit, q.cursor);
  return {
    references: items.map(({ target }) =>
      target.status === "ok"
        ? { kind: target.kind, id: short(target.id), title: target.title }
        : { kind: target.kind, id: short(target.id), missing: true },
    ),
    ...rest,
  };
}

export function searchPages(services: AppServices, input: unknown) {
  const q = parse(z.object({ query: z.string().default(""), tag: z.string().optional(), limit: limitSchema(10), cursor: z.string().optional() }), input);
  const needle = q.query.trim().toLowerCase();
  const only = q.tag === undefined ? undefined : asTag(q.tag);
  const tags = services.tags.byPage();
  const candidates = allPages(services)
    .map((page) => ({ ...page, tags: tags.get(page.id) ?? [] }))
    .filter((page) => only === undefined || page.tags.includes(only));
  const titled = candidates.filter((page) => page.title.toLowerCase().includes(needle));
  const pages = [...titled, ...candidates.filter((page) => !titled.includes(page) && matchingTag(page.tags, needle))];
  const { items, ...rest } = pageOf(pages, (p) => p.id, q.limit, q.cursor);
  return { pages: items.map((p) => ({ id: short(p.id), title: p.title, place: p.place, tags: p.tags })), ...rest };
}

export function readPage(services: AppServices, id: string, input: unknown) {
  const q = parse(textQuery(2000), input);
  const pageId = findPage(services, id);
  const page = services.blocks.getBlock(pageId)!;
  const tree = services.blocks.loadTree(pageId);
  return withAssets(
    {
      title: plainText(page.content) || "Untitled",
      tags: services.tags.tagsOf(pageId),
      ...cut(markdownOf(services, tree, q.anchors), q.maxChars, q.offset),
    },
    tree,
  );
}

// ----- Templates -----

/** The templates agents can create from, grouped by what they apply to. */
export function listTemplates(services: AppServices, input: unknown) {
  const { appliesTo } = parse(z.object({ appliesTo: z.enum(TEMPLATE_TARGETS).optional() }), input);
  return {
    templates: services.templates.list(appliesTo).map(({ id, name, appliesTo, titlePrefix }) => ({
      id: short(id),
      name,
      appliesTo,
      ...(titlePrefix ? { titlePrefix } : {}),
    })),
  };
}

/** The template an agent means: a name among those for the target, or an ID or prefix. It must apply to the target. */
function findTemplate(services: AppServices, given: string, target: TemplateTarget): string {
  const templates = services.templates.list();
  const named = templates.filter((template) => template.name.toLowerCase() === given.trim().toLowerCase());
  const template =
    named.find((template) => template.appliesTo === target) ??
    named[0] ??
    services.templates.get(resolveId(given, templates.map(({ id }) => id), "template"))!;
  if (template.appliesTo !== target) toTemplateRefusal(wrongTarget(template));
  return template.id;
}

// ----- Writes -----

const createBody = z.object({
  project: z.string().min(1),
  kind: z.enum(TASK_KINDS),
  title: z.string(),
  description: z.string().optional(),
  urgency: urgencySchema.optional(),
  schedule: z.unknown().optional(),
  iteratesOn: z.string().optional(),
  template: z.string().optional(),
});

/** Creates a task as the web forms do, with an optional Markdown description, after the template's blocks if one is given. */
export function createTask(services: AppServices, actor: AgentActor, input: unknown) {
  const body = parse(createBody, input);
  const title = body.title.trim();
  if (!title) throw new AgentError(422, "validation", "A task needs a title");
  if (body.kind !== "chore" && (body.urgency || body.schedule !== undefined))
    throw new AgentError(422, "validation", "Only chores take urgency and a schedule");
  if (body.kind !== "update" && body.iteratesOn) throw new AgentError(422, "validation", "Only updates iterate on work");
  if (body.kind === "update" && !body.iteratesOn)
    throw new AgentError(422, "validation", "An update needs `iteratesOn`: the done work it iterates on");

  const projectId = resolveId(
    body.project,
    services.projects.list().map((p) => p.id),
    "project",
  );
  const iteratesOn = body.iteratesOn ? findTask(services, body.iteratesOn).id : undefined;
  const templateId = body.template === undefined ? undefined : findTemplate(services, body.template, body.kind);
  const { blocks, warnings } = body.description ? blocksOf(services, body.description) : { blocks: [], warnings: [] };
  try {
    const task = services.tasks.create({
      id: crypto.randomUUID(),
      projectId,
      kind: body.kind,
      title,
      actor,
      ...(iteratesOn ? { iteratesOn } : {}),
      ...(templateId ? { templateId } : {}),
      ...(body.kind === "chore"
        ? {
            attributes: {
              urgency: body.urgency ?? "normal",
              ...(body.schedule !== undefined ? { schedule: body.schedule } : {}),
            },
          }
        : {}),
    });
    if (blocks.length > 0) appendBlocks(services, task.bodyPageId, blocks);
    return withWarnings({ ok: true as const, id: short(task.id), state: task.state }, warnings);
  } catch (error) {
    return toAgentError(error);
  }
}

const pageBody = z.object({
  title: z.string(),
  project: z.string().optional(),
  parent: z.string().optional(),
  markdown: z.string().optional(),
  tags: z.array(z.string()).optional(),
  template: z.string().optional(),
});

/**
 * Creates a page as the web forms do: a workspace page by default, a document
 * at the top of `project`'s library, or a page inside `parent` (any page),
 * after the existing ones, with optional Markdown content (after the
 * template's blocks, if one is given) and tags.
 */
export function createPage(services: AppServices, input: unknown) {
  const body = parse(pageBody, input);
  const title = body.title.trim();
  if (!title) throw new AgentError(422, "validation", "A page needs a title");
  if (body.project && body.parent)
    throw new AgentError(422, "validation", "Give `project` or `parent`, not both: a parent page already sets the place");

  let parentId: string | null = null;
  if (body.parent) {
    parentId = findPage(services, body.parent);
  } else if (body.project) {
    const projectId = resolveId(
      body.project,
      services.projects.list().map((p) => p.id),
      "project",
    );
    parentId = services.projects.get(projectId)!.libraryRootId;
  }
  // Checked before anything is created.
  const tags = (body.tags ?? []).map(asTag);
  const templateId = body.template === undefined ? undefined : findTemplate(services, body.template, "page");
  const { blocks, warnings } = body.markdown ? blocksOf(services, body.markdown) : { blocks: [], warnings: [] };
  const id = crypto.randomUUID();
  try {
    services.templates.createPage({ id, title, parentId, templateId, more: (afterId) => insertOps(blocks, id, afterId) });
  } catch (error) {
    throw new AgentError(422, "validation", error instanceof Error ? error.message : "The page couldn't be created");
  }
  if (tags.length > 0) services.tags.change(id, { add: tags });
  return withWarnings({ ok: true as const, id: short(id) }, warnings);
}

const tagsBody = z.object({ id: z.string(), add: z.array(z.string()).optional(), remove: z.array(z.string()).optional() });

/** Adds and removes tags on a page, a task's description or a project's home page, as the tag picker does. */
export function setPageTags(services: AppServices, actor: AgentActor, input: unknown) {
  const { id, add = [], remove = [] } = parse(tagsBody, input);
  if (add.length + remove.length === 0) throw new AgentError(422, "validation", "Give tags to `add` or to `remove`");
  const tasks = allTasks(services);
  const projects = services.projects.list();
  const resolved = resolveId(id, [...allPages(services), ...tasks, ...projects].map((item) => item.id), "page, task or project");
  const pageId =
    tasks.find((task) => task.id === resolved)?.bodyPageId ??
    projects.find((project) => project.id === resolved)?.homePageId ??
    resolved;
  try {
    return { ok: true as const, tags: services.tags.change(pageId, { add, remove }, actor) };
  } catch (error) {
    return toTagRefusal(error);
  }
}

const transitionBody = z.object({
  name: z.string().min(1),
  reason: z.string().optional(),
  title: z.string().optional(),
  next: z.boolean().optional(),
  scope: z.enum(["occurrence", "series"]).optional(),
});

/** The input a transition takes, from the agent's request; `undefined` for transitions without input. */
function transitionInput(task: TaskSummary, body: z.infer<typeof transitionBody>) {
  if (body.name === "promote") {
    const title = (body.title ?? task.title).trim();
    if (!title) throw new AgentError(422, "validation", "The work needs a title");
    return { workId: crypto.randomUUID(), title };
  }
  if (task.kind === "work" && body.name === "return") {
    if (!body.reason?.trim()) throw new AgentError(422, "validation", "A return needs a reason");
    return { reason: body.reason };
  }
  if (task.kind === "chore" && body.name === "complete") return body.next === undefined ? {} : { next: body.next };
  if (task.kind === "chore" && body.name === "cancel") return { scope: body.scope ?? "occurrence" };
  return undefined;
}

/**
 * Applies any transition the task's kind allows. A work task another agent
 * holds can't be changed. Promoting answers with the new work's ID.
 */
export function transition(services: AppServices, actor: AgentActor, id: string, input: unknown) {
  const body = parse(transitionBody, input);
  const task = findTask(services, id);
  if (body.name !== "start" || task.state === "in_progress") checkHeld(services, task, actor);
  const given = transitionInput(task, body);
  if (agentsOnlySuggest(task, body.name, (given as { scope?: string } | undefined)?.scope)) {
    throw new AgentError(403, "forbidden", `Agents can't ${body.name} this ${task.kind}`);
  }
  try {
    const result = body.name === "start" && task.kind === "work" && task.state === "in_progress"
      ? services.tasks.takeHold(task.id, actor)
      : services.tasks.transition(task.id, body.name, { actor, ...(given ? { input: given } : {}) });
    const work = body.name === "promote" ? { work: short((given as { workId: string }).workId) } : {};
    return { ok: true as const, state: result.state, ...work };
  } catch (error) {
    return toAgentError(error);
  }
}

const markdownBody = z.object({ markdown: z.string() });

export function comment(services: AppServices, actor: AgentActor, id: string, input: unknown) {
  const { markdown } = parse(markdownBody, input);
  const task = findTask(services, id);
  checkWork(task);
  checkHeld(services, task, actor);
  const { blocks, warnings } = blocksOf(services, markdown);
  if (blocks.length === 0) throw new AgentError(422, "validation", "The comment is empty");
  try {
    const added = services.comments.add({ id: crypto.randomUUID(), taskId: task.id, author: actor, blocks });
    return withWarnings({ ok: true as const, id: short(added.id) }, warnings);
  } catch (error) {
    return toAgentError(error);
  }
}

// ----- Findings -----

/** A finding by ID or 8-character prefix; comments are never found here. */
function findFinding(services: AppServices, id: string) {
  const ids = allTasks(services)
    .filter((t) => t.kind === "exploration")
    .flatMap((t) => services.comments.list(t.id, "finding").map((f) => f.id));
  return services.comments.get(resolveId(id, ids, "finding"))!;
}

/** Refuses changes to a finding the calling agent didn't write. */
function checkOwnFinding(finding: Comment, actor: AgentActor) {
  if (finding.author.kind !== "agent" || finding.author.name !== actor.name) {
    throw new AgentError(403, "forbidden", "Agents can only change their own findings");
  }
}

/** Adds a finding to an exploration, in any state: the one write agents may make on an idea. */
export function addFinding(services: AppServices, actor: AgentActor, id: string, input: unknown) {
  const { markdown } = parse(markdownBody, input);
  const task = findTask(services, id);
  const { blocks, warnings } = blocksOf(services, markdown);
  if (blocks.length === 0) throw new AgentError(422, "validation", "The finding is empty");
  try {
    const added = services.comments.add({ id: crypto.randomUUID(), taskId: task.id, kind: "finding", author: actor, blocks });
    return withWarnings({ ok: true as const, id: short(added.id) }, warnings);
  } catch (error) {
    return toAgentError(error);
  }
}

/** Replaces the content of the calling agent's own finding. */
export function editFinding(services: AppServices, actor: AgentActor, id: string, input: unknown) {
  const { markdown } = parse(markdownBody, input);
  const finding = findFinding(services, id);
  checkOwnFinding(finding, actor);
  const { blocks, warnings } = blocksOf(services, markdown);
  if (blocks.length === 0) throw new AgentError(422, "validation", "The finding is empty");
  try {
    services.comments.replace(finding.id, blocks, actor);
    return withWarnings({ ok: true as const }, warnings);
  } catch (error) {
    return toAgentError(error);
  }
}

export function deleteFinding(services: AppServices, actor: AgentActor, id: string) {
  const finding = findFinding(services, id);
  checkOwnFinding(finding, actor);
  services.comments.delete(finding.id, actor);
  return { ok: true as const };
}

export function appendDescription(services: AppServices, actor: AgentActor, id: string, input: unknown) {
  const { markdown } = parse(markdownBody, input);
  const task = findTask(services, id);
  checkWork(task);
  checkHeld(services, task, actor);
  const { blocks, warnings } = blocksOf(services, markdown);
  if (blocks.length === 0) throw new AgentError(422, "validation", "Nothing to add");
  appendBlocks(services, task.bodyPageId, blocks, (ops) => services.tasks.editBody(task.id, ops, actor));
  return withWarnings({ ok: true as const }, warnings);
}

// ----- Suggestions -----

const suggestBody = z.object({
  page: z.string().optional(),
  task: z.string().optional(),
  action: z.enum(["insert", "replace", "delete"]),
  after: z.string().optional(),
  inside: z.string().optional(),
  target: z.string().optional(),
  markdown: z.string().optional(),
  note: z.string().max(NOTE_MAX).optional(),
});

const fromSuggestionError = (error: unknown): never => {
  if (error instanceof SuggestionError) {
    const status = { not_found: 404, validation: 422, outdated: 409, resolved: 409, forbidden: 403 }[error.code];
    throw new AgentError(status, error.code, error.message);
  }
  throw error;
};

/** The block IDs in a page's tree, to resolve the short IDs an agent gives. */
function blockIds(services: AppServices, pageId: string): string[] {
  const ids: string[] = [];
  const visit = (node: TreeNode) => {
    for (const child of node.children ?? []) {
      ids.push(child.block.id);
      visit(child);
    }
  };
  const tree = services.blocks.loadTree(pageId);
  if (tree) visit(tree);
  return ids;
}

/** Proposes a change to a page or a task's description, for a human to approve or reject. */
export function suggest(services: AppServices, actor: AgentActor, input: unknown) {
  const body = parse(suggestBody, input);
  if (!body.page === !body.task) throw new AgentError(422, "validation", "Give `page` or `task`: where the suggestion goes");
  const pageId = body.task ? findTask(services, body.task).bodyPageId : findPage(services, body.page!);
  const ids = blockIds(services, pageId);
  const block = (id: string | undefined) => (id === undefined ? undefined : resolveId(id, ids, "block"));
  const { blocks, warnings } = body.markdown ? blocksOf(services, body.markdown) : { blocks: [], warnings: [] };
  try {
    const targetId = block(body.target);
    const suggestion = services.suggestions.suggest({
      pageId,
      action: body.action,
      afterId: block(body.after),
      insideId: block(body.inside),
      targetId,
      blocks,
      note: body.note,
      author: actor.name,
    });
    const target = targetId && services.blocks.getBlock(targetId);
    if (body.action === "replace" && target && target.type !== "table" && blocks.some((item) => item.children?.length)) {
      const kept = services.blocks.getChildren(target.id).length;
      if (kept) {
        const place = holdsChildren(blocks[0]!.type) ? "under the first proposed block" : "after the proposed blocks";
        warnings.push(`${kept} nested ${kept === 1 ? "block is" : "blocks are"} kept ${place}; do not repeat ${kept === 1 ? "it" : "them"} in the proposed Markdown.`);
      }
    }
    return withWarnings({ ok: true as const, id: short(suggestion.id) }, warnings);
  } catch (error) {
    return fromSuggestionError(error);
  }
}

const suggestActionBody = z
  .object({
    action: z.enum(["rename", "delete", "schedule", "transition"]),
    project: z.string().optional(),
    page: z.string().optional(),
    task: z.string().optional(),
    title: z.string().optional(),
    schedule: z.unknown().optional(),
    transition: z.enum(["cancel", "tombstone"]).optional(),
    scope: z.literal("series").optional(),
    note: z.string().max(NOTE_MAX).optional(),
  })
  .strict();

/** The fields each action takes besides its subject and note. */
const ACTION_FIELDS = { rename: ["title"], delete: [], schedule: ["schedule"], transition: ["transition", "scope"] } as const;

/** Proposes renaming or deleting a project, page or task, a chore's schedule, or an ending transition. */
export function suggestAction(services: AppServices, actor: AgentActor, input: unknown) {
  const body = parse(suggestActionBody, input);
  const given = (["project", "page", "task"] as const).filter((kind) => body[kind] !== undefined);
  if (given.length !== 1) throw new AgentError(422, "validation", "Give exactly one of `project`, `page` or `task`");
  const allowed: readonly string[] = ACTION_FIELDS[body.action];
  const extra = (["title", "schedule", "transition", "scope"] as const).filter((f) => body[f] !== undefined && !allowed.includes(f));
  if (extra.length) throw new AgentError(422, "validation", `A ${body.action} doesn't take \`${extra.join("`, `")}\``);

  const kind = given[0]!;
  const id =
    kind === "task"
      ? findTask(services, body.task!).id
      : kind === "project"
        ? resolveId(body.project!, services.projects.list().map((p) => p.id), "project")
        : resolveId(body.page!, allPages(services).map((p) => p.id), "page");

  let payload: ActionPayload;
  switch (body.action) {
    case "rename":
      if (body.title === undefined) throw new AgentError(422, "validation", "A rename needs a `title`");
      payload = { action: "rename", title: body.title };
      break;
    case "delete":
      payload = { action: "delete" };
      break;
    case "schedule":
      if (body.schedule === undefined) throw new AgentError(422, "validation", "Give `schedule`, or `null` to remove it");
      payload = { action: "schedule", schedule: body.schedule as Schedule | null };
      break;
    case "transition":
      if (!body.transition) throw new AgentError(422, "validation", "A transition needs `transition`: cancel or tombstone");
      payload = { action: "transition", name: body.transition, ...(body.scope ? { scope: body.scope } : {}) };
      break;
  }
  try {
    const suggestion = services.suggestions.suggestAction({ subject: { kind, id }, payload, note: body.note, author: actor.name });
    return { ok: true as const, id: short(suggestion.id) };
  } catch (error) {
    return fromSuggestionError(error);
  }
}

const findSuggestion = (services: AppServices, id: string) =>
  services.suggestions.get(resolveId(id, services.suggestions.idsStartingWith(id), "suggestion"))!;

/** A suggestion as lists show it. */
const suggestionSummary = (services: AppServices, suggestion: SuggestionView) => ({
  id: short(suggestion.id),
  action: suggestion.action,
  status: suggestion.state,
  place: placeOf(services, suggestion.pageId),
  ...(suggestion.subject ? { subject: `${suggestion.subject.kind}:${short(suggestion.subject.id)}` } : {}),
});

export function getSuggestion(services: AppServices, id: string) {
  const suggestion = findSuggestion(services, id);
  return {
    ...suggestionSummary(services, suggestion),
    revision: suggestion.revision,
    ...(suggestion.note ? { note: suggestion.note } : {}),
    ...(suggestion.state === "changes_requested"
      ? { feedback: suggestion.feedback.map((f) => ({ text: f.text, at: f.createdAt })) }
      : {}),
    ...(suggestion.resolvedAt ? { resolvedAt: suggestion.resolvedAt } : {}),
  };
}

const suggestionsQuery = z.object({
  state: z.enum(["pending", "outdated", "changes_requested"]).optional(),
  limit: limitSchema(10),
  cursor: z.string().optional(),
});

/** The calling agent's own open suggestions, oldest first: the ones with `changes_requested` have feedback to read. */
export function listSuggestions(services: AppServices, actor: AgentActor, input: unknown) {
  const q = parse(suggestionsQuery, input);
  const page = pageOf(services.suggestions.listByAuthor(actor.name, q.state), (s) => s.id, q.limit, q.cursor);
  return {
    suggestions: page.items.map((s) => suggestionSummary(services, s)),
    more: page.more,
    ...(page.cursor ? { cursor: page.cursor } : {}),
  };
}

const reviseBody = z
  .object({
    markdown: z.string().optional(),
    title: z.string().optional(),
    schedule: z.unknown().optional(),
    note: z.string().max(NOTE_MAX).optional(),
  })
  .strict();

/** What each action can change when revised, besides its note. */
const REVISE_FIELDS: Record<string, readonly string[]> = {
  insert: ["markdown"],
  replace: ["markdown"],
  delete: [],
  rename: ["title"],
  schedule: ["schedule"],
  transition: [],
};

/** Revises the agent's own open suggestion in place, after the human's feedback or of its own accord. */
export function reviseSuggestion(services: AppServices, actor: AgentActor, id: string, input: unknown) {
  const body = parse(reviseBody, input);
  const suggestion = findSuggestion(services, id);
  const allowed = REVISE_FIELDS[suggestion.action] ?? [];
  const extra = (["markdown", "title", "schedule"] as const).filter((f) => body[f] !== undefined && !allowed.includes(f));
  if (extra.length) {
    throw new AgentError(422, "validation", `A ${suggestion.action} suggestion can't be revised with \`${extra.join("`, `")}\``);
  }
  if (Object.values(body).every((v) => v === undefined)) {
    throw new AgentError(422, "validation", `Give something to change: ${[...allowed, "note"].map((f) => `\`${f}\``).join(", ")}`);
  }
  const { blocks, warnings } = body.markdown !== undefined ? blocksOf(services, body.markdown) : { blocks: undefined, warnings: [] };
  try {
    const revised = services.suggestions.revise({
      id: suggestion.id,
      author: actor.name,
      blocks,
      title: body.title,
      schedule: body.schedule as Schedule | null | undefined,
      note: body.note,
    });
    return withWarnings({ ok: true as const, revision: revised.revision }, warnings);
  } catch (error) {
    return fromSuggestionError(error);
  }
}

/** Takes back the agent's own pending suggestion. */
export function withdrawSuggestion(services: AppServices, actor: AgentActor, id: string) {
  const suggestion = findSuggestion(services, id);
  try {
    services.suggestions.withdraw(suggestion.id, actor.name);
    return { ok: true as const };
  } catch (error) {
    return fromSuggestionError(error);
  }
}

/** Approving and rejecting are for humans. */
export function resolveSuggestion(): never {
  throw new AgentError(403, "forbidden", "Only a human approves or rejects suggestions");
}

/** Inserts blocks (and their children) after a page's last block. */
function appendBlocks(
  services: AppServices,
  pageId: string,
  blocks: ReturnType<typeof fromMarkdown>,
  apply: (ops: Batch) => void = (ops) => services.blocks.apply(ops),
) {
  const ops = insertOps(blocks, pageId, services.blocks.getChildren(pageId).at(-1)?.id ?? null);
  try {
    apply(ops);
  } catch (error) {
    throw new AgentError(422, "validation", error instanceof Error ? error.message : "The description couldn't be changed");
  }
}

/** The operations inserting blocks (and their children) into `parentId`, starting after `afterId`. */
function insertOps(blocks: ReturnType<typeof fromMarkdown>, parentId: string, afterId: string | null): Batch[number][] {
  const ops: Batch[number][] = [];
  const add = (list: typeof blocks, parent: string, after: string | null) => {
    let previous = after;
    for (const { children, ...block } of list) {
      ops.push({ op: "insert", block, parentId: parent, afterId: previous });
      if (children?.length) add(children, block.id, null);
      previous = block.id;
    }
  };
  add(blocks, parentId, afterId);
  return ops;
}
