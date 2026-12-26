import { Button, Link, Stack, Table, Typography } from "@wildchild/design-system";
import { useState } from "react";
import { Link as RouterLink, redirect, useFetcher } from "react-router";

import { DeleteTemplateButton } from "../components/delete-template";
import { FormDialog } from "../components/form-dialog";
import { TemplateFields } from "../components/template-fields";
import type { ActionResult } from "../lib/forms.server";
import { services } from "../lib/services.server";
import { TEMPLATE_TARGET_LABELS } from "../lib/templates";
import { createTemplateAction, templateOptions } from "../lib/templates.server";
import type { Route } from "./+types/templates";

export function loader() {
  return { templates: templateOptions(services) };
}

/** Creates a template and opens it. */
export async function action({ request }: Route.ActionArgs) {
  const result = createTemplateAction(services, await request.formData());
  return result.ok ? redirect(`/templates/${result.id}`) : result;
}

export const meta = () => [{ title: "Templates" }];

export default function Templates({ loaderData }: Route.ComponentProps) {
  const [creating, setCreating] = useState(false);
  const fetcher = useFetcher<ActionResult>();
  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="h1">Templates</Typography>
        <Button onClick={() => setCreating(true)}>New template</Button>
      </Stack>
      <Typography color="text.secondary">
        New tasks and pages can start from a template, in every project. Changing one doesn't change what was already created from it.
      </Typography>
      <Table
        rows={loaderData.templates}
        getRowId={(template) => template.id}
        emptyState="No templates yet"
        columns={[
          {
            id: "name",
            header: "Name",
            cell: ({ id, name }) => (
              <Link component={RouterLink} to={`/templates/${id}`} variant="standalone">
                {name}
              </Link>
            ),
          },
          { id: "appliesTo", header: "Applies to", cell: ({ appliesTo }) => TEMPLATE_TARGET_LABELS[appliesTo] },
          { id: "titlePrefix", header: "Title prefix", cell: ({ titlePrefix }) => titlePrefix ?? "—" },
          { id: "actions", header: "Actions", cell: ({ id, name }) => <DeleteTemplateButton id={id} name={name} /> },
        ]}
      />
      <FormDialog open={creating} title="New template" confirmLabel="Create" fetcher={fetcher} onClose={() => setCreating(false)}>
        <TemplateFields result={fetcher.data} />
      </FormDialog>
    </Stack>
  );
}
