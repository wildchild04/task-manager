import type { AppServices } from "~/composition";
import type { Schedule } from "~/domain/chores/schedule";
import { mergeHistory } from "~/domain/tasks/task-events";
import type { Actor, TaskEvent, TaskSummary, TransitionRecord } from "~/domain/tasks/types";

import { describeSchedule, stateLabel } from "./format";
import { transitionStyle } from "./task-actions.server";

/** Something that happened to a task, in words. */
export type HistoryEntry = {
  id: string;
  type: "transition" | "event";
  label: string;
  /** States' IDs, for transitions. */
  from?: string;
  to?: string;
  /** Missing when it wasn't recorded. */
  actor?: Actor;
  note?: string;
  at: string;
};

const NOTE_LENGTH = 120;

const shorten = (text: string) => (text.length > NOTE_LENGTH ? `${text.slice(0, NOTE_LENGTH - 1).trimEnd()}…` : text);

function transitionLabel(task: TaskSummary, record: TransitionRecord): string {
  if (record.name === "hold_released") return `Released the hold of ${record.note}`;
  if (record.name === "hold_taken") return "Took over the task";
  return transitionStyle(task, record.name).label;
}

/** An event's line, and a note where it has more to say. */
function eventText(services: AppServices, event: TaskEvent): { label: string; note?: string } {
  const detail = event.detail ?? "";
  const written = () => shorten((event.targetId && services.comments.summary(event.targetId)?.title) || "");
  const referenced = () => {
    const target = event.targetId ? services.tasks.resolve({ kind: detail, id: event.targetId }) : undefined;
    return target?.status === "ok" ? shorten(target.title || "Untitled") : "Something deleted since";
  };
  switch (event.type) {
    case "created":
      return { label: detail === "promote" ? "Created by promotion" : detail ? "Created as the next occurrence" : "Created" };
    case "renamed":
      return { label: "Renamed", note: detail || "Untitled" };
    case "description_edited":
      return { label: "Edited the description" };
    case "tags_changed":
      return { label: "Changed the tags", note: detail };
    case "moved":
      return { label: `Moved to ${detail || "Untitled"}` };
    case "comment_added":
      return { label: "Commented", note: written() };
    case "comment_edited":
      return { label: "Edited a comment", note: written() };
    case "comment_deleted":
      return { label: "Deleted a comment" };
    case "finding_added":
      return { label: "Added a finding", note: written() };
    case "finding_edited":
      return { label: "Edited a finding", note: written() };
    case "finding_deleted":
      return { label: "Deleted a finding" };
    case "reference_added":
      return { label: "Added a reference", note: referenced() };
    case "reference_removed":
      return { label: "Removed a reference", note: referenced() };
    case "urgency_set":
      return { label: `Set the urgency to ${detail}` };
    case "schedule_set":
      return { label: "Set the schedule", note: describeSchedule(JSON.parse(detail) as Schedule) };
    case "schedule_removed":
      return { label: "Removed the schedule" };
    case "suggestion_made":
      return { label: `Suggested: ${detail}` };
    case "suggestion_revised":
      return { label: `Revised the suggestion: ${detail}` };
    case "suggestion_feedback":
      return { label: "Asked for changes to a suggestion", note: shorten(detail) };
    case "suggestion_approved":
      return { label: `Approved the suggestion: ${detail}` };
    case "suggestion_rejected":
      return { label: `Rejected the suggestion: ${detail}` };
    case "suggestion_withdrawn":
      return { label: `Withdrew the suggestion: ${detail}` };
    case "suggestion_reopened":
      return { label: `Reopened the suggestion: ${detail}` };
  }
}

/** Everything recorded about a task, newest first. */
export function historyEntries(services: AppServices, task: TaskSummary): HistoryEntry[] {
  const events = services.tasks.events(task.id);
  const entries = mergeHistory(services.tasks.history(task.id), events).map((item): HistoryEntry => {
    const { id, actor, at } = item;
    if ("name" in item) {
      const { fromState: from, toState: to, note } = item;
      return { id, type: "transition", label: transitionLabel(task, item), from, to, actor, ...(note ? { note } : {}), at };
    }
    const { label, note } = eventText(services, item);
    return { id, type: "event", label, actor, ...(note ? { note } : {}), at };
  });
  // Tasks from before events were recorded.
  if (!events.some((event) => event.type === "created")) {
    entries.unshift({ id: "created", type: "event", label: "Created", at: task.createdAt });
  }
  return entries.reverse();
}

export const stateChange = ({ from, to }: HistoryEntry) => (from && to ? { from: stateLabel(from), to: stateLabel(to) } : {});
