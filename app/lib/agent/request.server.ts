import type { AppServices } from "~/composition";

import * as api from "./functions.server";
import type { AgentActor } from "./functions.server";
import { AgentError } from "./support.server";

type Handler = (services: AppServices, actor: AgentActor, params: Record<string, string>, input: unknown) => unknown;

/** Every agent function, by method and path pattern (`:id` is a segment). */
const ROUTES: { method: "GET" | "POST"; path: string; handler: Handler }[] = [
  { method: "GET", path: "projects", handler: (s) => api.listProjects(s) },
  { method: "POST", path: "projects", handler: (s, _a, _p, input) => api.createProject(s, input) },
  { method: "GET", path: "tasks", handler: (s, _a, _p, input) => api.listTasks(s, input) },
  { method: "POST", path: "tasks", handler: (s, a, _p, input) => api.createTask(s, a, input) },
  { method: "GET", path: "templates", handler: (s, _a, _p, input) => api.listTemplates(s, input) },
  { method: "GET", path: "task/:id", handler: (s, a, p) => api.getTask(s, a, p.id!) },
  { method: "GET", path: "task/:id/description", handler: (s, _a, p, input) => api.readDescription(s, p.id!, input) },
  { method: "GET", path: "task/:id/comments", handler: (s, _a, p, input) => api.listComments(s, p.id!, input) },
  { method: "GET", path: "task/:id/asset/:asset", handler: (s, _a, p) => api.readTaskAsset(s, p.id!, p.asset!) },
  { method: "GET", path: "task/:id/history", handler: (s, _a, p, input) => api.listHistory(s, p.id!, input) },
  { method: "GET", path: "task/:id/references", handler: (s, _a, p, input) => api.listReferences(s, p.id!, input) },
  { method: "POST", path: "task/:id/transition", handler: (s, a, p, input) => api.transition(s, a, p.id!, input) },
  { method: "POST", path: "task/:id/comment", handler: (s, a, p, input) => api.comment(s, a, p.id!, input) },
  { method: "GET", path: "task/:id/findings", handler: (s, _a, p, input) => api.listFindings(s, p.id!, input) },
  { method: "POST", path: "task/:id/finding", handler: (s, a, p, input) => api.addFinding(s, a, p.id!, input) },
  { method: "POST", path: "finding/:id", handler: (s, a, p, input) => api.editFinding(s, a, p.id!, input) },
  { method: "POST", path: "finding/:id/delete", handler: (s, a, p) => api.deleteFinding(s, a, p.id!) },
  { method: "POST", path: "task/:id/description", handler: (s, a, p, input) => api.appendDescription(s, a, p.id!, input) },
  { method: "GET", path: "pages", handler: (s, _a, _p, input) => api.searchPages(s, input) },
  { method: "POST", path: "pages", handler: (s, _a, _p, input) => api.createPage(s, input) },
  { method: "GET", path: "page/:id", handler: (s, _a, p, input) => api.readPage(s, p.id!, input) },
  { method: "GET", path: "page/:id/asset/:asset", handler: (s, _a, p) => api.readPageAsset(s, p.id!, p.asset!) },
  { method: "POST", path: "page-tags", handler: (s, a, _p, input) => api.setPageTags(s, a, input) },
  { method: "POST", path: "suggest", handler: (s, a, _p, input) => api.suggest(s, a, input) },
  { method: "POST", path: "suggest-action", handler: (s, a, _p, input) => api.suggestAction(s, a, input) },
  { method: "GET", path: "suggestions", handler: (s, a, _p, input) => api.listSuggestions(s, a, input) },
  { method: "GET", path: "suggestion/:id", handler: (s, _a, p) => api.getSuggestion(s, p.id!) },
  { method: "POST", path: "suggestion/:id/revise", handler: (s, a, p, input) => api.reviseSuggestion(s, a, p.id!, input) },
  { method: "POST", path: "suggestion/:id/withdraw", handler: (s, a, p) => api.withdrawSuggestion(s, a, p.id!) },
  { method: "POST", path: "suggestion/:id/approve", handler: () => api.resolveSuggestion() },
  { method: "POST", path: "suggestion/:id/reject", handler: () => api.resolveSuggestion() },
  { method: "GET", path: "markdown", handler: () => api.markdownGuide() },
];

function match(method: string, path: string) {
  const segments = path.split("/").filter(Boolean);
  for (const route of ROUTES) {
    const pattern = route.path.split("/");
    if (route.method !== method || pattern.length !== segments.length) continue;
    const params: Record<string, string> = {};
    if (
      pattern.every((part, i) =>
        part.startsWith(":") ? ((params[part.slice(1)] = decodeURIComponent(segments[i]!)), true) : part === segments[i],
      )
    ) {
      return { route, params };
    }
  }
  return undefined;
}


const json = (status: number, body: unknown) => Response.json(body, { status });
const refuse = (status: number, code: string, message: string) => json(status, { error: { code, message } });

/** The services with uploaded images' URLs absolute (on this request's origin), as agents read them. */
function withOrigin(services: AppServices, origin: string): AppServices {
  const { content } = services;
  return {
    ...services,
    content: {
      put: (bytes, type) => content.put(bytes, type),
      get: (id) => content.get(id),
      delete: (id) => content.delete(id),
      url: (id) => new URL(content.url(id), origin).href,
    },
  };
}

/**
 * Answers one agent request: the agent's own token decides who it is (any
 * `X-Agent-Name` is ignored), then the function for `path` (the part after
 * `/api/agent/`) runs as that agent.
 */
export async function handleAgentRequest(services: AppServices, request: Request, path: string): Promise<Response> {
  const auth = request.headers.get("authorization") ?? "";
  const name = auth.startsWith("Bearer ") ? services.agentTokens.authenticate(auth.slice(7).trim()) : undefined;
  if (!name) return refuse(401, "unauthorized", "Missing, unknown or revoked token: register this agent in Settings and use its token");

  const found = match(request.method, path);
  if (!found) return refuse(404, "not_found", `No agent function ${request.method} ${path}`);

  let input: unknown = Object.fromEntries(new URL(request.url).searchParams);
  if (request.method === "POST") {
    try {
      input = await request.json();
    } catch {
      return refuse(400, "bad_request", "The body must be JSON");
    }
  }
  try {
    const scoped = withOrigin(services, new URL(request.url).origin);
    return json(200, await found.route.handler(scoped, { kind: "agent", name }, found.params, input));
  } catch (error) {
    if (error instanceof AgentError) return refuse(error.status, error.code, error.message);
    console.error("Agent API error", error);
    return refuse(500, "internal", "Something went wrong");
  }
}
