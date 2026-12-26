import { BatchError } from "~/domain/blocks/errors";
import { ProjectError } from "~/domain/projects/project.service";
import { TaskError } from "~/domain/tasks/errors";
import { TemplateError } from "~/domain/templates/types";

export type FieldErrors = Record<string, string>;

/**
 * What an action returns: success (with where to go next, when it created
 * something to open), or the errors and the submitted values to show again.
 */
export type ActionResult =
  | { ok: true; id: string; redirectTo?: string }
  | { ok: false; fieldErrors: FieldErrors; formError?: string; values: Record<string, string> };

/** The submitted text fields, trimmed. */
export function formValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData) if (typeof value === "string") values[key] = value.trim();
  return values;
}

export const invalid = (values: Record<string, string>, fieldErrors: FieldErrors, formError?: string): ActionResult => ({
  ok: false,
  fieldErrors,
  values,
  ...(formError ? { formError } : {}),
});

/**
 * Turns a domain rejection into a form error. Validation problems are shown
 * on `field` (or the whole form when it is `null`), and a template's on the
 * field it names; anything that isn't a
 * domain error is a bug and is rethrown.
 */
export function domainError(error: unknown, values: Record<string, string>, field: string | null = "title"): ActionResult {
  if (error instanceof TaskError || error instanceof ProjectError) {
    return error.code === "validation" && field !== null
      ? invalid(values, { [field]: error.message })
      : invalid(values, {}, error.message);
  }
  if (error instanceof TemplateError) return invalid(values, { [error.field]: error.message });
  if (error instanceof BatchError) return invalid(values, {}, error.error.message);
  throw error;
}
