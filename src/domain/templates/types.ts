import { TASK_KINDS } from "../tasks/types";

/** Owner kind of a template's body page. */
export const TEMPLATE_OWNER_KIND = "template";

/** What a template can apply to, in the order they're listed. */
export const TEMPLATE_TARGETS = [...TASK_KINDS, "page"] as const;
export type TemplateTarget = (typeof TEMPLATE_TARGETS)[number];

export const TEMPLATE_NAME_MAX = 100;
export const TITLE_PREFIX_MAX = 50;

/** A starting title and body for new tasks of one kind, or for new pages. */
export type Template = {
  id: string;
  name: string;
  appliesTo: TemplateTarget;
  /** Put in front of new titles, with a space; stored trimmed. */
  titlePrefix: string | null;
  bodyPageId: string;
  createdAt: string;
  updatedAt: string;
};

export class TemplateError extends Error {
  constructor(
    readonly code: "validation" | "not_found",
    message: string,
    /** The input that was refused: one of the template's own, or the choice of a template. */
    readonly field: "name" | "appliesTo" | "titlePrefix" | "template" = "template",
  ) {
    super(message);
    this.name = "TemplateError";
  }
}
