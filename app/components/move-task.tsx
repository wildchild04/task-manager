import { Button, Select, Typography } from "@wildchild/design-system";
import { useState } from "react";
import { useFetcher } from "react-router";

import type { ActionResult } from "../lib/forms.server";
import type { TaskOverviewView } from "../lib/task-overview.server";
import { fieldError, FormDialog, lastValue } from "./form-dialog";

/** What moves along with the task, if anything. */
function together(kindLabel: string, others: number): string | undefined {
  if (others === 0) return undefined;
  const tasks = others === 1 ? "1 other task" : `${others} other tasks`;
  return kindLabel === "chore" ? `The rest of its series moves with it: ${tasks}.` : `Its lineage moves with it: ${tasks}.`;
}

/** Moves the task to another project. Shows nothing while there's no other project. */
export function MoveTaskButton({ kindLabel, move }: { kindLabel: string; move: TaskOverviewView["move"] }) {
  const [open, setOpen] = useState(false);
  if (move.projects.length === 0) return null;
  return (
    <>
      <Button size="small" variant="text" onClick={() => setOpen(true)}>
        Move…
      </Button>
      {open && <MoveTaskDialog kindLabel={kindLabel} move={move} onClose={() => setOpen(false)} />}
    </>
  );
}

function MoveTaskDialog({ kindLabel, move, onClose }: { kindLabel: string; move: TaskOverviewView["move"]; onClose: () => void }) {
  const fetcher = useFetcher<ActionResult>();
  const more = together(kindLabel, move.others);
  return (
    <FormDialog open title={`Move this ${kindLabel}`} confirmLabel="Move" fetcher={fetcher} onClose={onClose}>
      <input type="hidden" name="intent" value="move" />
      <Select
        name="projectId"
        label="Project"
        required
        fullWidth
        defaultValue={lastValue(fetcher.data, "projectId") ?? move.projects[0]!.id}
        options={move.projects.map((project) => ({ value: project.id, label: project.title }))}
        {...fieldError(fetcher.data, "projectId")}
      />
      <Typography variant="body2" color="text.secondary">
        {[more, "Links, comments and history are kept."].filter(Boolean).join(" ")}
      </Typography>
    </FormDialog>
  );
}
