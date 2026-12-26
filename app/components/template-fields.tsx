import { Select, TextField } from "@wildchild/design-system";

import type { ActionResult } from "../lib/forms.server";
import { TEMPLATE_TARGET_LABELS, type TemplateOption } from "../lib/templates";
import { fieldError, lastValue } from "./form-dialog";

/** A template's own fields, for creating one and for its screen. */
export function TemplateFields({ result, initial }: { result: ActionResult | undefined; initial?: TemplateOption }) {
  return (
    <>
      <TextField
        name="name"
        label="Name"
        required
        fullWidth
        defaultValue={lastValue(result, "name") ?? initial?.name}
        {...fieldError(result, "name")}
      />
      <Select
        name="appliesTo"
        label="Applies to"
        fullWidth
        defaultValue={lastValue(result, "appliesTo") ?? initial?.appliesTo ?? "work"}
        options={Object.entries(TEMPLATE_TARGET_LABELS).map(([value, label]) => ({ value, label }))}
        {...fieldError(result, "appliesTo")}
      />
      <TextField
        name="titlePrefix"
        label="Title prefix"
        fullWidth
        defaultValue={lastValue(result, "titlePrefix") ?? initial?.titlePrefix ?? undefined}
        helperText="Optional, for example [bug]. It goes in front of new titles."
        {...fieldError(result, "titlePrefix")}
      />
    </>
  );
}
