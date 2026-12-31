import { z } from "zod";

/**
 * Successful agent API responses, exposed as MCP structured output.  These
 * schemas are deliberately passthrough: a newer app may add a response field
 * without making an installed MCP server reject it.
 */
const response = <T extends z.ZodRawShape>(shape: T) => z.object(shape).passthrough();
const warning = z.array(z.string()).optional();
/** Optional only for an app older than this server, which doesn't send them. */
const tags = z.array(z.string()).optional();
const paging = { more: z.boolean(), cursor: z.string().optional() };
const id = z.string();
/** An ISO time. Optional for an app older than this server, which doesn't send it, or for what hasn't happened. */
const at = z.string().optional();
const summary = response({ id, fullId: id, kind: z.string(), state: z.string(), title: z.string() });
const ok = response({ ok: z.literal(true) });

export const outputs = {
  list_projects: response({ projects: z.array(response({ id, fullId: id, title: z.string() })) }),
  create_project: response({ ok: z.literal(true), id }),
  list_tasks: response({ tasks: z.array(summary), ...paging }),
  list_templates: response({ templates: z.array(response({ id, name: z.string(), appliesTo: z.string(), titlePrefix: z.string().optional() })) }),
  create_task: response({ ok: z.literal(true), id, state: z.string(), warnings: warning }),
  get_task: response({
    ...summary.shape,
    project: id,
    projectFullId: id,
    heldBy: z.string().optional(),
    transitions: z.array(z.string()),
    counts: response({ comments: z.number(), references: z.number(), findings: z.number().optional() }),
  }),
  read_description: response({ tags, markdown: z.string(), more: z.boolean(), offset: z.number().optional(), assets: z.array(response({ id, alt: z.string() })).optional() }),
  list_comments: response({ comments: z.array(response({ id, author: z.string(), at, editedAt: at, markdown: z.string() })), ...paging }),
  list_history: response({ entries: z.array(response({ id, type: z.string(), label: z.string(), from: z.string().optional(), to: z.string().optional(), actor: z.string().optional(), note: z.string().optional(), at: z.string() })), ...paging }),
  list_references: response({ references: z.array(response({ kind: z.string(), id, title: z.string().optional(), missing: z.literal(true).optional() })), ...paging }),
  transition: response({ ok: z.literal(true), state: z.string(), work: id.optional() }),
  comment: response({ ok: z.literal(true), id, warnings: warning }),
  list_findings: response({ findings: z.array(response({ id, author: z.string(), at, editedAt: at, markdown: z.string() })), ...paging }),
  add_finding: response({ ok: z.literal(true), id, warnings: warning }),
  edit_finding: response({ ok: z.literal(true), warnings: warning }),
  delete_finding: ok,
  append_description: response({ ok: z.literal(true), warnings: warning }),
  search_pages: response({ pages: z.array(response({ id, title: z.string(), place: z.string(), tags })), ...paging }),
  read_page: response({ title: z.string(), tags, markdown: z.string(), more: z.boolean(), offset: z.number().optional(), assets: z.array(response({ id, alt: z.string() })).optional() }),
  read_page_asset: response({ id, type: z.string(), size: z.number(), width: z.number().optional(), height: z.number().optional() }),
  create_page: response({ ok: z.literal(true), id, warnings: warning }),
  set_page_tags: response({ ok: z.literal(true), tags: z.array(z.string()) }),
  suggest: response({ ok: z.literal(true), id, warnings: warning }),
  suggest_action: response({ ok: z.literal(true), id }),
  get_suggestion: response({ id, action: z.string(), status: z.string(), place: z.string(), subject: z.string().optional(), revision: z.number(), note: z.string().optional(), feedback: z.array(response({ text: z.string(), at: z.string().optional() })).optional(), resolvedAt: z.string().optional() }),
  list_suggestions: response({ suggestions: z.array(response({ id, action: z.string(), status: z.string(), place: z.string(), subject: z.string().optional() })), ...paging }),
  revise_suggestion: response({ ok: z.literal(true), revision: z.number(), warnings: warning }),
  withdraw_suggestion: ok,
  get_markdown_guide: response({ blocks: z.array(response({ type: z.string(), markdown: z.string(), example: z.string() })), inline: z.unknown(), unsupported: z.unknown() }),
};
