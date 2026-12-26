import { Select } from "@wildchild/design-system";
import { useState } from "react";
import { useRouteLoaderData } from "react-router";

import type { TemplateTarget } from "~/domain/templates/types";

import type { ActionResult } from "../lib/forms.server";
import { NO_TEMPLATE } from "../lib/templates";
import type { loader as shellLoader } from "../routes/shell";
import { fieldError, lastValue } from "./form-dialog";

/** Chooses the template a new task or page starts from. Nothing when no template applies to it. */
export function TemplateSelect({ target, result }: { target: TemplateTarget; result: ActionResult | undefined }) {
  const templates = useRouteLoaderData<typeof shellLoader>("routes/shell")?.templates.filter((t) => t.appliesTo === target) ?? [];
  const [chosen, setChosen] = useState(lastValue(result, "template") ?? NO_TEMPLATE);
  if (templates.length === 0) return null;
  // It may have been deleted, here or in another tab, since it was chosen.
  const template = templates.find((t) => t.id === chosen);
  return (
    <Select
      name="template"
      label="Template"
      fullWidth
      value={template?.id ?? NO_TEMPLATE}
      onChange={setChosen}
      options={[{ value: NO_TEMPLATE, label: "Blank" }, ...templates.map((t) => ({ value: t.id, label: t.name }))]}
      helperText={template?.titlePrefix ? `Puts "${template.titlePrefix}" in front of the title` : undefined}
      {...fieldError(result, "template")}
    />
  );
}
