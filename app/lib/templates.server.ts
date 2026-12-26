import type { AppServices } from "~/composition";
import { TemplateError } from "~/domain/templates/types";

import { type ActionResult, domainError, formValues } from "./forms.server";
import { NO_TEMPLATE, type TemplateOption } from "./templates";

/** Every template, grouped by what it applies to, for the dialogs and the Templates screen. */
export const templateOptions = (services: AppServices): TemplateOption[] =>
  services.templates.list().map(({ id, name, appliesTo, titlePrefix }) => ({ id, name, appliesTo, titlePrefix }));

/** The template chosen in a create form, if any. */
export const chosenTemplate = (values: Record<string, string>): string | undefined =>
  values.template && values.template !== NO_TEMPLATE ? values.template : undefined;

const fieldsOf = (values: Record<string, string>) => ({
  name: values.name ?? "",
  appliesTo: values.appliesTo ?? "",
  titlePrefix: values.titlePrefix ?? "",
});

export function createTemplateAction(services: AppServices, form: FormData): ActionResult {
  const values = formValues(form);
  try {
    return { ok: true, id: services.templates.create(crypto.randomUUID(), fieldsOf(values)).id };
  } catch (error) {
    return domainError(error, values);
  }
}

export function updateTemplateAction(services: AppServices, id: string, form: FormData): ActionResult {
  const values = formValues(form);
  try {
    return { ok: true, id: services.templates.update(id, fieldsOf(values)).id };
  } catch (error) {
    return domainError(error, values);
  }
}

/** Deletes a template; one that's already gone is fine. */
export function deleteTemplate(services: AppServices, id: string): void {
  try {
    services.templates.delete(id);
  } catch (error) {
    if (!(error instanceof TemplateError && error.code === "not_found")) throw error;
  }
}
