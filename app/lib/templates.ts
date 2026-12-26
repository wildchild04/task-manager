import type { Template, TemplateTarget } from "~/domain/templates/types";

/** The Template select's value for starting without one. */
export const NO_TEMPLATE = "none";

export type TemplateOption = Pick<Template, "id" | "name" | "appliesTo" | "titlePrefix">;

/** What templates can apply to, as shown, in order. */
export const TEMPLATE_TARGET_LABELS: Record<TemplateTarget, string> = {
  exploration: "Explorations",
  update: "Updates",
  work: "Work",
  chore: "Chores",
  page: "Pages",
};
