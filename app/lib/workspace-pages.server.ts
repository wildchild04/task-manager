import type { AppServices } from "~/composition";

import { type ActionResult, domainError, formValues, invalid } from "./forms.server";
import { chosenTemplate } from "./templates.server";

/** Creates a top-level workspace page from the `title` field, after the existing ones, from the `template` if one is chosen. */
export function createWorkspacePageAction(services: AppServices, formData: FormData): ActionResult {
  const values = formValues(formData);
  if (!values.title) return invalid(values, { title: "A page needs a title" });
  const id = crypto.randomUUID();
  try {
    services.templates.createPage({ id, title: values.title, parentId: null, templateId: chosenTemplate(values) });
  } catch (error) {
    return domainError(error, values);
  }
  return { ok: true, id };
}
