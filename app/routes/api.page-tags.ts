import { changePageTags } from "../lib/page-tags.server";
import { services } from "../lib/services.server";
import type { Route } from "./+types/api.page-tags";

/** Changes a page's tags: `{ pageId, add?, remove? }` as JSON, answering `{ ok: true, tags }` or `{ ok: false, message }`. */
export async function action({ request }: Route.ActionArgs) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, message: "The tags couldn't be read" }, { status: 400 });
  }
  const result = changePageTags(services, body);
  return Response.json(result, { status: result.ok ? 200 : 422 });
}
