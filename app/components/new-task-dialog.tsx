import { Alert, Select, TextField } from "@wildchild/design-system";
import { useFetcher } from "react-router";

import type { TaskListSlug } from "../lib/format";
import { TASK_LISTS } from "../lib/format";
import type { ActionResult } from "../lib/forms.server";
import { ChoreFields } from "./chore-fields";
import { fieldError, FormDialog, lastValue } from "./form-dialog";
import { TemplateSelect } from "./template-select";

export function NewTaskDialog({ projectId, slug, doneWork, onClose, onCreated }: {
  projectId: string;
  slug: TaskListSlug;
  doneWork: { id: string; title: string }[];
  onClose: () => void;
  onCreated?: (id: string) => void;
}) {
  const fetcher = useFetcher<ActionResult>();
  const list = TASK_LISTS[slug];
  const unavailable = list.kind === "update" && doneWork.length === 0;
  return (
    <FormDialog open title={`New ${list.singular}`} confirmLabel="Create" fetcher={fetcher} onClose={onClose}
      onSuccess={(result) => onCreated?.(result.id)} action={`/projects/${projectId}/${slug}`} confirmDisabled={unavailable}>
      {unavailable ? (
        <Alert severity="info" role="status">An update iterates on work that is done. This project has no done work yet.</Alert>
      ) : list.kind === "chore" ? (
        <ChoreFields result={fetcher.data} />
      ) : (
        <>
          <TextField name="title" label="Title" required fullWidth defaultValue={lastValue(fetcher.data, "title")} {...fieldError(fetcher.data, "title")} />
          {list.kind === "update" && (
            <Select name="iteratesOn" label="Iterates on" required fullWidth
              defaultValue={lastValue(fetcher.data, "iteratesOn") ?? doneWork[0]!.id}
              options={doneWork.map((work) => ({ value: work.id, label: work.title }))} {...fieldError(fetcher.data, "iteratesOn")} />
          )}
        </>
      )}
      {!unavailable && <TemplateSelect target={list.kind} result={fetcher.data} />}
    </FormDialog>
  );
}
