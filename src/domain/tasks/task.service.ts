import { batchStaysWithin } from "../blocks/batch-scope";
import { COMMENT_OWNER_KIND } from "../comments/types";
import { copyOps } from "../blocks/copy";
import { plainText } from "../blocks/text";
import type { Batch, NewBlock } from "../blocks/types";
import type { ProtectionHook } from "../blocks/validate";
import { choreAttributes } from "../chores/schedule";
import { retagMovedPage, tagNewPage } from "../tags/tag.service";
import { applyTemplate } from "../templates/template.service";
import type { Repositories, UnitOfWork } from "../unit-of-work";
import { TaskError } from "./errors";
import { kinds } from "./kinds";
import type { ReferenceableKinds } from "./referenceable";
import { resolveEntity } from "./referenceable";
import { recordTaskEvent } from "./task-events";
import type { TaskFilter } from "./task.repository";
import type {
  Actor,
  EntityRef,
  LineageNode,
  Relation,
  RelationType,
  ResolvedEntity,
  ResolvedRelation,
  Task,
  TaskEvent,
  TaskKind,
  TaskSummary,
  TransitionRecord,
} from "./types";
import { HUMAN, TASK_KINDS, TASK_OWNER_KIND } from "./types";

/** A task's body page can be edited through block batches but never deleted. */
export const taskProtection: ProtectionHook = ({ op, targetIsRoot }) =>
  op.op === "delete" && targetIsRoot ? "A task's body page cannot be deleted" : undefined;

/**
 * Removes a task with its comments, body page, history and relations from it.
 * Must run inside a unit of work. Pointers from elsewhere (references,
 * mentions, the lineage of tasks born from it) are kept and resolve as missing.
 */
export function removeTask(repos: Repositories, task: Task): void {
  // Ordinary edits can't remove these owned roots; this removes them on purpose.
  const bypass = { bypassProtectionFor: [TASK_OWNER_KIND, COMMENT_OWNER_KIND] };
  for (const comment of repos.comments.listByTask(task.id)) {
    repos.blocks.apply([{ op: "delete", id: comment.bodyBlockId }], bypass);
    repos.comments.delete(comment.id);
  }
  repos.blocks.apply([{ op: "delete", id: task.bodyPageId }], bypass);
  repos.tasks.delete(task.id);
}

export type CreateTaskInput = {
  id: string;
  projectId: string;
  kind: TaskKind;
  title: string;
  attributes?: Record<string, unknown>;
  /** Required for updates: the done work task this update iterates on. */
  iteratesOn?: string;
  /** Anything this task draws on: tombstoned ideas, other tasks, pages, single blocks. */
  references?: EntityRef[];
  /** The template its title and body start from; it must apply to the kind. */
  templateId?: string;
  /** Who creates it: the human by default. */
  actor?: Actor;
};

export type TransitionOptions = { actor?: Actor; note?: string; input?: unknown };

/** What `return` hands to the comments domain, inside the transition's unit of work. */
export type ReturnedWork = {
  task: Task;
  actor: Actor;
  reason: string;
  commentId?: string;
  commentBlocks: NewBlock[];
  at: string;
};

export type TaskServiceOptions = {
  newId?: () => string;
  now?: () => string;
  /** The workspace time zone for wall-clock schedules; defaults to the server's. */
  timeZone?: string;
  /** Called when work is returned, to post the return comment. Throwing rolls the return back. */
  onReturn?: (repositories: Repositories, returned: ReturnedWork) => void;
};

type ReturnInput = { reason: string; bodyBatch?: Batch; commentBlocks?: NewBlock[]; commentId?: string };

const fail = (code: TaskError["code"], message: string): never => {
  throw new TaskError(code, message);
};

export class TaskService {
  private readonly newId: () => string;
  private readonly now: () => string;
  readonly timeZone: string;

  constructor(
    private readonly uow: UnitOfWork,
    private readonly referenceable: ReferenceableKinds,
    private readonly options: TaskServiceOptions = {},
  ) {
    this.newId = options.newId ?? (() => crypto.randomUUID());
    this.now = options.now ?? (() => new Date().toISOString());
    this.timeZone = options.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  }

  private get repos(): Repositories {
    return this.uow.repositories;
  }

  // ----- Tasks -----

  create(input: CreateTaskInput): TaskSummary {
    const at = this.now();
    const task = this.uow.run((repos) => {
      const task = this.insertTask(repos, input, at);
      recordTaskEvent(repos, { taskId: task.id, type: "created", actor: input.actor ?? HUMAN }, at);
      if (input.kind === "update") {
        if (!input.iteratesOn) fail("invalid_relation", "An update must iterate on a done work task");
        this.insertRelation(repos, "iterates_on", task, { kind: "task", id: input.iteratesOn! }, at);
      } else if (input.iteratesOn) {
        fail("invalid_relation", "Only updates iterate on work");
      }
      for (const ref of input.references ?? []) this.insertRelation(repos, "references", task, ref, at);
      return task;
    });
    return this.summarize(task);
  }

  /** Deletes a task of any kind, in any state, for good (see `removeTask`). */
  delete(id: string): void {
    this.uow.run((repos) => {
      const task = repos.tasks.get(id) ?? fail("not_found", `Task ${id} does not exist`);
      removeTask(repos, task);
    });
  }

  get(id: string): TaskSummary | undefined {
    const task = this.repos.tasks.get(id);
    return task && this.summarize(task);
  }

  list(projectId: string, filter: TaskFilter = {}): TaskSummary[] {
    return this.repos.tasks.list(projectId, filter).map((task) => this.summarize(task));
  }

  /**
   * Inserts a task and its body page. Must run inside a unit of work.
   * `initialize: false` keeps derived attributes as given (for chore occurrences).
   */
  private insertTask(repos: Repositories, input: CreateTaskInput, at: string, initialize = true): Task {
    if (!input.id) fail("validation", "A task needs an ID");
    if (!(TASK_KINDS as readonly string[]).includes(input.kind)) fail("validation", `Unknown task kind: ${input.kind}`);
    if (repos.tasks.get(input.id)) fail("duplicate_id", `Task ${input.id} already exists`);
    if (!repos.projects.get(input.projectId)) fail("not_found", `Project ${input.projectId} does not exist`);

    const definition = kinds[input.kind];
    const attributes = definition.attributes.safeParse(input.attributes ?? {});
    if (!attributes.success) {
      fail("validation", `Invalid attributes for ${input.kind}: ${attributes.error.issues[0]?.message ?? "invalid"}`);
    }

    const initialized =
      initialize && definition.initialize
        ? definition.initialize(attributes.data!, { id: input.id, now: new Date(at), timeZone: this.timeZone })
        : attributes.data!;
    const task: Task = {
      id: input.id,
      projectId: input.projectId,
      kind: input.kind,
      state: definition.initial,
      bodyPageId: this.newId(),
      attributes: initialized,
      createdAt: at,
      updatedAt: at,
    };
    const { title, ops } = applyTemplate(repos, input.templateId, {
      target: input.kind,
      title: input.title,
      pageId: task.bodyPageId,
      newId: this.newId,
    });
    repos.blocks.apply([
      {
        op: "insert",
        block: { id: task.bodyPageId, type: "page", content: [{ text: title }] },
        owner: { kind: TASK_OWNER_KIND, id: task.id },
      },
      ...ops,
    ]);
    repos.tasks.insert(task);
    tagNewPage(repos, task.bodyPageId, task.projectId, at);
    return task;
  }

  private summarize(task: Task): TaskSummary {
    const page = this.repos.blocks.getBlock(task.bodyPageId);
    return { ...task, title: page ? plainText(page.content) : "" };
  }

  // ----- Lifecycle -----

  /** Applies a named transition, its effect and its history entry in one unit of work. */
  transition(taskId: string, name: string, options: TransitionOptions = {}): TaskSummary {
    const actor = options.actor ?? HUMAN;
    if (actor.kind === "agent" && !actor.name) fail("validation", "An agent actor needs a name");

    const task = this.uow.run((repos) => {
      const task = repos.tasks.get(taskId) ?? fail("not_found", `Task ${taskId} does not exist`);
      const definition = kinds[task.kind];
      const transition = definition.transitions[name];
      if (!transition) fail("invalid_transition", `A ${task.kind} has no transition "${name}"`);
      if (!transition!.from.includes(task.state)) {
        fail("invalid_transition", `Cannot ${name} a ${task.kind} that is ${task.state}`);
      }

      let input: unknown = undefined;
      if (transition!.input) {
        const parsed = transition!.input.safeParse(options.input ?? {});
        if (!parsed.success) fail("validation", parsed.error.issues[0]?.message ?? `Invalid input for ${name}`);
        input = parsed.data;
      }

      const at = this.now();
      transition!.effect?.({
        task,
        input,
        actor,
        at,
        repositories: repos,
        timeZone: this.timeZone,
        newId: this.newId,
        createTask: ({ id, projectId, kind, title, attributes }) => {
          const created = this.insertTask(repos, { id, projectId, kind, title, attributes }, at, attributes === undefined);
          recordTaskEvent(repos, { taskId: created.id, type: "created", actor, detail: name }, at);
          return created;
        },
        copyBody: (fromTaskId, toTaskId) => this.copyBody(repos, fromTaskId, toTaskId),
      });
      if (task.kind === "work" && name === "return") {
        const { reason, bodyBatch, commentBlocks, commentId } = input as ReturnInput;
        this.applyBodyBatch(repos, task, bodyBatch);
        if (bodyBatch?.length) recordTaskEvent(repos, { taskId: task.id, type: "description_edited", actor }, at);
        this.options.onReturn?.(repos, { task, actor, reason, commentId, commentBlocks: commentBlocks ?? [], at });
      }

      repos.tasks.updateState(task.id, transition!.to, at);
      const record: TransitionRecord = {
        id: this.newId(),
        taskId: task.id,
        name,
        fromState: task.state,
        toState: transition!.to,
        actor,
        note: transition!.note?.(input) ?? options.note ?? null,
        at,
      };
      repos.tasks.appendTransition(record);
      return { ...task, state: transition!.to, updatedAt: at };
    });
    return this.summarize(task);
  }

  /**
   * Copies the content of one task's body page into another's (see `copyOps`).
   */
  private copyBody(repos: Repositories, fromTaskId: string, toTaskId: string) {
    const from = repos.tasks.get(fromTaskId) ?? fail("not_found", `Task ${fromTaskId} does not exist`);
    const to = repos.tasks.get(toTaskId) ?? fail("not_found", `Task ${toTaskId} does not exist`);
    const ops = copyOps(repos.blocks.loadTree(from.bodyPageId)?.children ?? [], to.bodyPageId, this.newId);
    if (ops.length > 0) repos.blocks.apply(ops);
  }

  /** Applies a batch that must stay inside the task's body page. */
  private applyBodyBatch(repos: Repositories, task: Task, batch: Batch | undefined) {
    if (!batch || batch.length === 0) return;
    const tree = repos.blocks.loadTree(task.bodyPageId);
    const ids = new Set<string>();
    const collect = (node: NonNullable<typeof tree>) => {
      ids.add(node.block.id);
      node.children?.forEach(collect);
    };
    if (tree) collect(tree);
    if (!batchStaysWithin(ids, batch)) fail("validation", "The body update must only change the task's body page");
    repos.blocks.apply(batch);
  }

  /**
   * The other tasks that move with a task, as they have to share its project:
   * its lineage, or the rest of a chore's series.
   */
  movesWith(taskId: string): TaskSummary[] {
    const task = this.get(taskId);
    if (!task) return [];
    if (task.kind === "chore") {
      const { seriesId } = choreAttributes(task);
      return this.list(task.projectId, { kind: "chore" }).filter((other) => other.id !== taskId && choreAttributes(other).seriesId === seriesId);
    }
    const flatten = (node: LineageNode): TaskSummary[] => [node.task, ...node.children.flatMap(flatten)];
    const lineage = this.lineage(taskId);
    return lineage ? flatten(lineage).filter((other) => other.id !== taskId) : [];
  }

  /** Moves a task to another project, with the tasks that have to share its project (see `movesWith`). */
  move(taskId: string, projectId: string): TaskSummary {
    const moved = this.uow.run((repos) => {
      const task = repos.tasks.get(taskId) ?? fail("not_found", `Task ${taskId} does not exist`);
      const project = repos.projects.get(projectId) ?? fail("not_found", `Project ${projectId} does not exist`);
      if (task.projectId === projectId) fail("validation", "The task is already in this project");
      const at = this.now();
      const home = repos.blocks.getBlock(project.homePageId);
      const detail = home ? plainText(home.content) : "";
      for (const { id, bodyPageId, projectId: from, updatedAt } of [task, ...this.movesWith(taskId)]) {
        // The others keep their time, so they don't jump to the top of the new project's lists.
        repos.tasks.updateProject(id, projectId, id === taskId ? at : updatedAt);
        retagMovedPage(repos, bodyPageId, from, projectId, at);
        recordTaskEvent(repos, { taskId: id, type: "moved", actor: HUMAN, targetId: projectId, detail }, at);
      }
      return { ...task, projectId, updatedAt: at };
    });
    return this.summarize(moved);
  }

  /** Changes a task's title or description: a batch on its body page, checked by the caller to stay inside it. */
  editBody(taskId: string, batch: Batch, actor: Actor = HUMAN): void {
    this.uow.run((repos) => {
      const task = repos.tasks.get(taskId) ?? fail("not_found", `Task ${taskId} does not exist`);
      const before = this.summarize(task).title;
      repos.blocks.apply(batch);
      const at = this.now();
      const { title } = this.summarize(task);
      if (title !== before) recordTaskEvent(repos, { taskId, type: "renamed", actor, detail: title }, at);
      if (batch.some((op) => op.op !== "update" || op.id !== task.bodyPageId)) {
        recordTaskEvent(repos, { taskId, type: "description_edited", actor }, at);
      }
    });
  }

  /** The task's transitions, oldest first. */
  history(taskId: string): TransitionRecord[] {
    return this.repos.tasks.history(taskId);
  }

  /** What else happened to the task, oldest first. */
  events(taskId: string): TaskEvent[] {
    return this.repos.tasks.events(taskId);
  }

  /** The agent currently holding in-progress work, if any. */
  holder(taskId: string): string | undefined {
    const task = this.repos.tasks.get(taskId) ?? fail("not_found", `Task ${taskId} does not exist`);
    return this.holderOf(this.repos, task);
  }

  /** Releases an agent's hold without changing the work task's state. */
  releaseHold(taskId: string): TaskSummary {
    const task = this.uow.run((repos) => {
      const task = repos.tasks.get(taskId) ?? fail("not_found", `Task ${taskId} does not exist`);
      const heldBy = this.holderOf(repos, task);
      if (!heldBy) fail("invalid_transition", "This task is not held by an agent");
      const at = this.now();
      repos.tasks.appendTransition({
        id: this.newId(), taskId: task.id, name: "hold_released", fromState: task.state, toState: task.state,
        actor: HUMAN, note: heldBy!, at,
      });
      repos.tasks.updateState(task.id, task.state, at);
      return { ...task, updatedAt: at };
    });
    return this.summarize(task);
  }

  /** Lets an agent take an in-progress work task that has no current holder. */
  takeHold(taskId: string, actor: Extract<Actor, { kind: "agent" }>): TaskSummary {
    const task = this.uow.run((repos) => {
      const task = repos.tasks.get(taskId) ?? fail("not_found", `Task ${taskId} does not exist`);
      if (task.kind !== "work" || task.state !== "in_progress") fail("invalid_transition", "Only in-progress work can be taken over");
      const heldBy = this.holderOf(repos, task);
      if (heldBy) fail("invalid_transition", `This task is held by ${heldBy}`);
      const at = this.now();
      repos.tasks.appendTransition({
        id: this.newId(), taskId: task.id, name: "hold_taken", fromState: task.state, toState: task.state,
        actor, note: null, at,
      });
      repos.tasks.updateState(task.id, task.state, at);
      return { ...task, updatedAt: at };
    });
    return this.summarize(task);
  }

  private holderOf(repos: Repositories, task: Task): string | undefined {
    if (task.kind !== "work" || task.state !== "in_progress") return undefined;
    for (const record of repos.tasks.history(task.id).slice().reverse()) {
      if (record.name === "hold_released") return undefined;
      if ((record.name === "start" || record.name === "hold_taken") && record.actor.kind === "agent") return record.actor.name;
    }
    return undefined;
  }

  // ----- Relations -----

  /** Adds a relation. Only `references` can be added this way; lineage relations come from create and promote. */
  addRelation(type: RelationType, fromTaskId: string, to: EntityRef): Relation {
    if (type === "born_from") fail("invalid_relation", "born_from is created only by promote");
    if (type === "iterates_on") fail("invalid_relation", "iterates_on is given when an update is created");
    return this.uow.run((repos) => {
      const from = repos.tasks.get(fromTaskId) ?? fail("not_found", `Task ${fromTaskId} does not exist`);
      const at = this.now();
      const relation = this.insertRelation(repos, type, from, to, at);
      recordTaskEvent(repos, { taskId: from.id, type: "reference_added", actor: HUMAN, targetId: to.id, detail: to.kind }, at);
      return relation;
    });
  }

  addReference(fromTaskId: string, to: EntityRef): Relation {
    return this.addRelation("references", fromTaskId, to);
  }

  /** Removes a relation. Lineage relations are permanent. */
  removeRelation(relationId: string): void {
    this.uow.run((repos) => {
      const relation = repos.tasks.getRelation(relationId) ?? fail("not_found", `Relation ${relationId} does not exist`);
      if (relation.type !== "references") fail("invalid_relation", `${relation.type} relations are permanent`);
      repos.tasks.deleteRelation(relationId);
      const { fromTaskId: taskId, to } = relation;
      recordTaskEvent(repos, { taskId, type: "reference_removed", actor: HUMAN, targetId: to.id, detail: to.kind }, this.now());
    });
  }

  removeReference(fromTaskId: string, to: EntityRef): void {
    const relation = this.repos.tasks
      .outgoing(fromTaskId, "references")
      .find((r) => r.to.kind === to.kind && r.to.id === to.id);
    if (!relation) fail("not_found", `Task ${fromTaskId} does not reference ${to.kind}:${to.id}`);
    this.removeRelation(relation!.id);
  }

  /** Relations from a task, with their targets resolved (a deleted block resolves as missing). */
  relations(taskId: string, type?: RelationType): ResolvedRelation[] {
    return this.repos.tasks.outgoing(taskId, type).map((relation) => ({
      ...relation,
      target: this.resolve(relation.to),
    }));
  }

  /** What a reference points at, or that it's missing. */
  resolve(ref: EntityRef): ResolvedEntity {
    return resolveEntity(this.referenceable, ref) ?? { status: "missing", ...ref };
  }

  /** Relations pointing at an entity, for example the updates of a work task or the tasks referencing an idea. */
  incoming(to: EntityRef, type?: RelationType): Relation[] {
    return this.repos.tasks.incoming(to, type);
  }

  private insertRelation(repos: Repositories, type: RelationType, from: Task, to: EntityRef, at: string): Relation {
    if (type === "iterates_on") {
      const target = repos.tasks.get(to.id);
      if (to.kind !== "task" || !target) fail("invalid_relation", "An update must iterate on an existing work task");
      if (target!.kind !== "work" || target!.state !== "done") {
        fail("invalid_relation", "An update must iterate on work that is done");
      }
      if (target!.projectId !== from.projectId) fail("invalid_relation", "An update must stay in its work's project");
    }
    if (type === "references") {
      if (to.kind === "task" && to.id === from.id) fail("invalid_relation", "A task cannot reference itself");
      const resolved = resolveEntity(this.referenceable, to);
      if (!resolved) fail("invalid_relation", `Unknown entity kind: ${to.kind}`);
      if (resolved!.status === "missing") fail("not_found", `${to.kind} ${to.id} does not exist`);
      if (repos.tasks.outgoing(from.id, "references").some((r) => r.to.kind === to.kind && r.to.id === to.id)) {
        fail("invalid_relation", `Task ${from.id} already references ${to.kind}:${to.id}`);
      }
    }
    const relation: Relation = { id: this.newId(), type, fromTaskId: from.id, to, createdAt: at };
    repos.tasks.insertRelation(relation);
    return relation;
  }

  // ----- Lineage -----

  /**
   * The feature's history around a task: from its root exploration (or the
   * first work, if none) through every work and update that follows.
   */
  lineage(taskId: string): LineageNode | undefined {
    const start = this.repos.tasks.get(taskId);
    if (!start || start.kind === "chore") return undefined;

    // Walk back: work → the idea it was born from; update → the work it iterates on.
    let root = start;
    const seen = new Set<string>();
    for (;;) {
      seen.add(root.id);
      const back = root.kind === "work" ? "born_from" : root.kind === "update" ? "iterates_on" : undefined;
      const parentId = back && this.repos.tasks.outgoing(root.id, back)[0]?.to.id;
      const parent = parentId ? this.repos.tasks.get(parentId) : undefined;
      if (!parent || seen.has(parent.id)) break;
      root = parent;
    }

    // Walk forward: idea → work born from it; work → updates iterating on it.
    const build = (task: Task): LineageNode => {
      const forward = task.kind === "work" ? "iterates_on" : "born_from";
      const children = this.repos.tasks
        .incoming({ kind: "task", id: task.id }, forward)
        .map((relation) => this.repos.tasks.get(relation.fromTaskId))
        .filter((child): child is Task => child !== undefined);
      return { task: this.summarize(task), children: children.map(build) };
    };
    return build(root);
  }
}
