import type { Repositories } from "../unit-of-work";
import type { Actor, TaskEvent, TaskEventType } from "./types";
import { TASK_OWNER_KIND } from "./types";

/** The editor saves as it's typed in, so edits this close together are one event. */
const SAME_EDIT_MS = 10 * 60 * 1000;
const EDITS: readonly TaskEventType[] = ["renamed", "description_edited", "comment_edited", "finding_edited"];

export type NewTaskEvent = { taskId: string; type: TaskEventType; actor: Actor; targetId?: string; detail?: string };

const nameOf = (actor: Actor) => (actor.kind === "agent" ? actor.name : null);

/**
 * Records what happened to a task. Must run inside the unit of work of the
 * change itself, so neither is kept without the other. Does nothing when the
 * change deleted the task.
 */
export function recordTaskEvent(repos: Repositories, event: NewTaskEvent, at: string): void {
  if (!repos.tasks.get(event.taskId)) return;
  const { targetId = null, detail = null, ...rest } = event;
  const last = EDITS.includes(event.type) ? repos.tasks.lastEvent(event.taskId) : undefined;
  if (
    last &&
    last.type === event.type &&
    last.targetId === targetId &&
    nameOf(last.actor) === nameOf(event.actor) &&
    Date.parse(at) - Date.parse(last.at) < SAME_EDIT_MS &&
    // A transition in between keeps the edits before and after it apart.
    !repos.tasks.history(event.taskId).some((record) => record.at > last.at)
  ) {
    repos.tasks.updateEvent(last.id, detail, at);
    return;
  }
  repos.tasks.appendEvent({ ...rest, id: crypto.randomUUID(), targetId, detail, at });
}

/** Records an event on the task whose description a page is, if it is one. */
export function recordOnPage(repos: Repositories, pageId: string, event: Omit<NewTaskEvent, "taskId">, at: string): void {
  const owner = repos.blocks.getBlock(pageId)?.owner;
  if (owner?.kind === TASK_OWNER_KIND) recordTaskEvent(repos, { ...event, taskId: owner.id }, at);
}

/**
 * A task's transitions and events in one list, oldest first. One request can
 * write several at the same time: then creating comes first, and the outcome
 * of a suggestion after what approving it did.
 */
export function mergeHistory<R extends { at: string }>(records: readonly R[], events: readonly TaskEvent[]): (R | TaskEvent)[] {
  const rank = (type: TaskEventType) => (type === "created" ? 0 : type.startsWith("suggestion_") ? 3 : 1);
  return [...events.map((entry) => ({ entry, rank: rank(entry.type) })), ...records.map((entry) => ({ entry, rank: 2 }))]
    .sort((a, b) => (a.entry.at < b.entry.at ? -1 : a.entry.at > b.entry.at ? 1 : a.rank - b.rank))
    .map(({ entry }) => entry);
}
