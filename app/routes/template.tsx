import { Alert, Breadcrumbs, Button, Stack, Typography } from "@wildchild/design-system";
import { useState } from "react";
import { data, Link as RouterLink, redirect, useFetcher } from "react-router";

import { Blocks } from "../blocks/block-view";
import { MentionTargetsContext } from "../blocks/rich-text";
import { DeleteTemplateButton } from "../components/delete-template";
import { NotFound } from "../components/not-found";
import { TemplateFields } from "../components/template-fields";
import { PageEditor } from "../editor/page-editor";
import type { ActionResult } from "../lib/forms.server";
import { editablePage } from "../lib/page-edit.server";
import { buildBodyView } from "../lib/page-view.server";
import { services } from "../lib/services.server";
import { deleteTemplate, updateTemplateAction } from "../lib/templates.server";
import { useHydrated } from "../lib/use-hydrated";
import type { Route } from "./+types/template";

export function loader({ params }: Route.LoaderArgs) {
  const template = services.templates.get(params.templateId);
  const body = template && buildBodyView(services.blocks, template.bodyPageId, services.suggestions, services.content);
  const editable = editablePage(services, "template", params.templateId);
  if (!template || !body || !editable) return data({ template: null, body: null, editable: null }, { status: 404 });
  const { id, name, appliesTo, titlePrefix } = template;
  return { template: { id, name, appliesTo, titlePrefix }, body, editable };
}

/** Saves the template's name, target and prefix, or deletes it (`intent=delete`). */
export async function action({ params, request }: Route.ActionArgs) {
  const form = await request.formData();
  if (form.get("intent") !== "delete") return updateTemplateAction(services, params.templateId, form);
  deleteTemplate(services, params.templateId);
  return redirect("/templates");
}

export function meta({ data }: Route.MetaArgs) {
  return [{ title: data?.template ? `${data.template.name} · Templates` : "Not found" }];
}

export default function Template({ loaderData }: Route.ComponentProps) {
  const { template, body, editable } = loaderData;
  const hydrated = useHydrated();
  const fetcher = useFetcher<ActionResult>();
  const [statusSlot, setStatusSlot] = useState<HTMLElement | null>(null);
  if (!template) return <NotFound />;
  const result = fetcher.data;
  const saving = fetcher.state !== "idle";

  return (
    <Stack spacing={5}>
      <Stack spacing={1}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Breadcrumbs
            items={[
              { id: "templates", label: "Templates", to: "/templates", component: RouterLink },
              { id: template.id, label: template.name },
            ]}
          />
          <DeleteTemplateButton id={template.id} name={template.name} />
        </Stack>
        <Typography variant="h1">{template.name}</Typography>
      </Stack>
      <fetcher.Form method="post" key={template.id} className="template-form" aria-label="Template details">
        <Stack spacing={4}>
          {result && !result.ok && result.formError && (
            <Alert severity="error" role="alert">
              {result.formError}
            </Alert>
          )}
          <TemplateFields result={result} initial={template} />
          <Stack direction="row" spacing={2} alignItems="center">
            <Button type="submit" variant="outlined" disabled={saving}>
              {saving ? "Saving…" : "Save details"}
            </Button>
            <span role="status">{result?.ok && !saving ? "Saved" : ""}</span>
          </Stack>
        </Stack>
      </fetcher.Form>
      <section aria-label="Template content">
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="h2">Content</Typography>
          <span ref={setStatusSlot} />
        </Stack>
        {hydrated ? (
          <PageEditor
            key={editable.id}
            page={editable}
            statusSlot={statusSlot}
            emptyText="Empty template. Click to write what new tasks or pages start with."
          />
        ) : (
          <MentionTargetsContext.Provider value={body.mentions}>
            <div className="page-body">
              <Blocks blocks={body.blocks} />
            </div>
          </MentionTargetsContext.Provider>
        )}
      </section>
    </Stack>
  );
}
