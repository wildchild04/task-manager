export const TASK_KINDS = ["exploration", "update", "work", "chore"] as const;
export type TaskKind = (typeof TASK_KINDS)[number];

/** Owner kind of a task's body page. */
export const TASK_OWNER_KIND = "task";

/** Who did something: the single human user, or an agent identified by name. */
export type Actor = { kind: "human" } | { kind: "agent"; name: string };

export const HUMAN: Actor = { kind: "human" };

export type Task = {
  id: string;
  projectId: string;
  kind: TaskKind;
  state: string;
  bodyPageId: string;
  attributes: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

/** A task with its title read from the body page. */
export type TaskSummary = Task & { title: string };

/** One applied transition. History entries are never changed or deleted. */
export type TransitionRecord = {
  id: string;
  taskId: string;
  name: string;
  fromState: string;
  toState: string;
  actor: Actor;
  note: string | null;
  at: string;
};

export const TASK_EVENT_TYPES = [
  "created",
  "renamed",
  "description_edited",
  "tags_changed",
  "comment_added",
  "comment_edited",
  "comment_deleted",
  "finding_added",
  "finding_edited",
  "finding_deleted",
  "moved",
  "reference_added",
  "reference_removed",
  "urgency_set",
  "schedule_set",
  "schedule_removed",
  "suggestion_made",
  "suggestion_revised",
  "suggestion_feedback",
  "suggestion_approved",
  "suggestion_rejected",
  "suggestion_withdrawn",
  "suggestion_reopened",
] as const;
export type TaskEventType = (typeof TASK_EVENT_TYPES)[number];

/** Something that happened to a task other than a transition (see `recordTaskEvent`). */
export type TaskEvent = {
  id: string;
  taskId: string;
  type: TaskEventType;
  actor: Actor;
  /** What it was about: a comment, a suggestion, a referenced entity. */
  targetId: string | null;
  /** A short value: the new title, the urgency, the new project's title, the referenced kind, the schedule as JSON, what was suggested. */
  detail: string | null;
  at: string;
};

export const RELATION_TYPES = ["born_from", "iterates_on", "references"] as const;
export type RelationType = (typeof RELATION_TYPES)[number];

/** A reference to anything referenceable: a kind registered by its domain, plus an ID. */
export type EntityRef = { kind: string; id: string };

export type Relation = {
  id: string;
  type: RelationType;
  fromTaskId: string;
  to: EntityRef;
  createdAt: string;
};

export type ResolvedEntity = { status: "ok"; kind: string; id: string; title: string } | { status: "missing"; kind: string; id: string };

/** A relation with its target resolved. */
export type ResolvedRelation = Relation & { target: ResolvedEntity };

export type LineageNode = { task: TaskSummary; children: LineageNode[] };
