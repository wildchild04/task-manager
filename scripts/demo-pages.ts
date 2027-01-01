import { fromMarkdown, type MarkdownWriter } from "~/domain/blocks/markdown";
import { plainText } from "~/domain/blocks/text";
import type { NewBlock } from "~/domain/blocks/types";
import type { AppServices } from "~/composition";

type Nested = NewBlock & { children?: Nested[] };

/** Markdown as blocks, the way agents write pages. Mentions take the full IDs of tasks and pages. */
export function blocksOf(services: AppServices, markdown: string): Nested[] {
  const writer: MarkdownWriter = {
    newId: () => crypto.randomUUID(),
    findTarget: (kind, id) => {
      const pageId = kind === "task" ? services.tasks.get(id)?.bodyPageId : id;
      const page = pageId && services.blocks.getBlock(pageId);
      return page ? { pageId: page.id, href: `/${kind}s/${id}`, title: plainText(page.content) } : null;
    },
  };
  const warnings: string[] = [];
  const blocks = fromMarkdown(markdown, writer, warnings) as Nested[];
  if (warnings.length > 0) throw new Error(`A demo page's Markdown isn't supported: ${warnings.join("; ")}`);
  return blocks;
}

export const CODE_PAGE = `Code is coloured by its language, and long lines wrap. Click into a block to edit it, and its language's name to change that.

# Languages

\`\`\`ts
type Task = { id: string; title: string; state: "todo" | "in_progress" | "done" };

/** The tasks that aren't finished, most recently changed first, which is a long enough comment to wrap on most screens. */
export const open = (tasks: Task[]) => tasks.filter((task) => task.state !== "done");
\`\`\`

\`\`\`go
func main() {
	fmt.Println("Go", 1+1)
}
\`\`\`

\`\`\`sql
SELECT id, title FROM tasks WHERE state = 'todo' ORDER BY updated_at DESC;
\`\`\`

# A diff

\`\`\`diff
--- a/app/greeting.ts
+++ b/app/greeting.ts
@@ -1,4 +1,5 @@
 export function greeting(name: string) {
-  return "Hello " + name;
+  const known = name.trim();
+  return known ? \`Hello \${known}, it's good to see you again after all this time\` : "Hello";
 }
\`\`\`

# Diagrams

Change the code and the diagram follows.

\`\`\`mermaid
graph LR
  A[Agent suggests] --> B{You review}
  B -->|approve| C[Page changes]
  B -->|ask for changes| A
  B -->|reject| D[Nothing changes]
\`\`\`

\`\`\`mermaid
sequenceDiagram
  Agent->>App: suggest
  App-->>You: waiting for review
  You->>App: approve
  App-->>Agent: approved
\`\`\`

This one can't be drawn, and says why:

\`\`\`mermaid
graph TD
  A[Start] -->
\`\`\`
`;

export const MEDIA_PAGE = `# Tables

| Feature | Where | Done |
|---|---|---|
| **Diffs** | Code blocks | Yes |
| Diagrams | \`mermaid\` blocks | Yes |
| Moving tasks | Task page | Yes |

A wide table scrolls sideways inside the page:

| Identifier | Description | Created by | Last changed by | Current state | Where it's used |
|---|---|---|---|---|---|
| \`export_pages_as_markdown_v2\` | \`a_long_name_in_a_narrow_column\` | \`planner_agent_one\` | \`builder_agent_two\` | \`waiting_for_review\` | \`library_and_workspace\` |

# Callouts

> [!NOTE]
> Something good to know.

> [!TIP]
> Something that makes it easier.

> [!WARNING]
> Something to be careful with.

> [!CAUTION]
> Something that can't be undone.

# An image

It's larger than the window. Zoom in to see its thin lines, and drag to move around.
`;

export const mentionsPage = (task: string, page: string) => `Type \`@\` to mention a page or a task. Point at a mention to open it, change its label, or go back to its title.

- With its title: @[](task:${task})
- With a label of its own: @[the export work](task:${task})
- A label with brackets: @[\\[Export\\] Markdown](task:${task})
- A page: @[](page:${page})

The mentioned pages list this one under "Mentioned in". This page also has tags, under its title: search for one in the top bar to find it.
`;
