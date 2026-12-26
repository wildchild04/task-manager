import { Dialog, IconButton, Typography } from "@wildchild/design-system";
import { useState } from "react";
import { useFetcher } from "react-router";

/** A template's delete button, with its confirmation. Deleting ends on the Templates screen. */
export function DeleteTemplateButton({ id, name }: { id: string; name: string }) {
  const fetcher = useFetcher();
  const [open, setOpen] = useState(false);
  const busy = fetcher.state !== "idle";
  return (
    <>
      <IconButton ariaLabel={`Delete ${name}`} icon="delete" onClick={() => setOpen(true)} />
      <Dialog
        open={open}
        title={`Delete "${name}"?`}
        onClose={() => setOpen(false)}
        cancelAction={{ label: "Cancel", onClick: () => setOpen(false) }}
        confirmAction={{
          label: busy ? "Deleting…" : "Delete",
          color: "error",
          disabled: busy,
          onClick: () => void fetcher.submit({ intent: "delete" }, { method: "post", action: `/templates/${id}` }),
        }}
      >
        <Typography>The template will be deleted for good. Tasks and pages already created from it are kept.</Typography>
      </Dialog>
    </>
  );
}
