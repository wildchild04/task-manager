import type { AppServices } from "~/composition";
import type { CreateTaskInput } from "~/domain/tasks/task.service";
import type { TaskKind } from "~/domain/tasks/types";
import type { NewBlock, Operation, RichText } from "~/domain/blocks/types";

import { demoImage } from "./demo-image";
import { blocksOf, CODE_PAGE, MEDIA_PAGE, mentionsPage } from "./demo-pages";

/** Fixed IDs make seeding idempotent: if the welcome page exists, there is nothing to do. */
const id = (name: string) => `seed-${name}`;
const text = (value: string): RichText => [{ text: value }];

/** Inserts blocks as consecutive children of a parent, each after the previous one. */
function children(parentId: string, blocks: (NewBlock & { children?: NewBlock[] })[]): Operation[] {
  const ops: Operation[] = [];
  let afterId: string | null = null;
  for (const { children: nested, ...block } of blocks) {
    ops.push({ op: "insert", block, parentId, afterId });
    if (nested) ops.push(...children(block.id, nested));
    afterId = block.id;
  }
  return ops;
}

const welcome: Operation[] = [
  { op: "insert", block: { id: id("welcome"), type: "page", content: text("Welcome") }, parentId: null },
  ...children(id("welcome"), [
    { id: id("welcome-intro"), type: "paragraph", content: text("This workspace is seeded with sample pages.") },
    {
      id: id("welcome-tip"),
      type: "paragraph",
      content: [
        { text: "Open " },
        { text: "Block showcase", marks: ["bold"] },
        { text: " to see every block type rendered." },
      ],
    },
  ]),
];

const showcase: Operation[] = [
  {
    op: "insert",
    block: { id: id("showcase"), type: "page", content: text("Block showcase") },
    parentId: null,
    afterId: id("welcome"),
  },
  ...children(id("showcase"), [
    { id: id("h1"), type: "heading", props: { level: 1 }, content: text("Headings") },
    { id: id("h2"), type: "heading", props: { level: 2 }, content: text("Second level") },
    { id: id("h3"), type: "heading", props: { level: 3 }, content: text("Third level") },
    { id: id("marks-heading"), type: "heading", props: { level: 1 }, content: text("Text and marks") },
    {
      id: id("marks"),
      type: "paragraph",
      content: [
        { text: "Plain, " },
        { text: "bold", marks: ["bold"] },
        { text: ", " },
        { text: "italic", marks: ["italic"] },
        { text: ", " },
        { text: "underline", marks: ["underline"] },
        { text: ", " },
        { text: "strikethrough", marks: ["strikethrough"] },
        { text: ", " },
        { text: "inline code", marks: ["code"] },
        { text: " and a " },
        { text: "link", marks: [{ type: "link", href: "https://github.com/wildchild04" }] },
        { text: "." },
      ],
    },
    { id: id("quote"), type: "quote", content: text("A quote block, for things worth repeating.") },
    { id: id("lists-heading"), type: "heading", props: { level: 1 }, content: text("Lists and todos") },
    { id: id("todo-done"), type: "todo", props: { checked: true }, content: text("A finished todo") },
    { id: id("todo-open"), type: "todo", props: { checked: false }, content: text("An open todo") },
    {
      id: id("bullet-1"),
      type: "bulleted_list_item",
      content: text("A bullet"),
      children: [{ id: id("bullet-1-1"), type: "bulleted_list_item", content: text("A nested bullet") }],
    },
    { id: id("bullet-2"), type: "bulleted_list_item", content: text("Another bullet") },
    { id: id("num-1"), type: "numbered_list_item", content: text("First") },
    { id: id("num-2"), type: "numbered_list_item", content: text("Second") },
    { id: id("num-break"), type: "paragraph", content: text("A paragraph restarts the numbering:") },
    { id: id("num-3"), type: "numbered_list_item", content: text("First again") },
    {
      id: id("toggle"),
      type: "toggle",
      content: text("A toggle with children"),
      children: [
        { id: id("toggle-1"), type: "paragraph", content: text("Toggle content is nested under it.") },
        { id: id("toggle-2"), type: "todo", content: text("Even todos") },
      ],
    },
    { id: id("divider"), type: "divider" },
    { id: id("pages-heading"), type: "heading", props: { level: 1 }, content: text("Pages and references") },
    {
      id: id("subpage"),
      type: "page",
      content: text("A sub-page"),
      children: [{ id: id("subpage-body"), type: "paragraph", content: text("Sub-pages are separate pages.") }],
    },
    { id: id("ref-page"), type: "reference", props: { targetId: id("welcome") } },
    { id: id("ref-block"), type: "reference", props: { targetId: id("welcome-tip") } },
    { id: id("doomed"), type: "paragraph", content: text("This block is deleted below.") },
    { id: id("ref-missing"), type: "reference", props: { targetId: id("doomed") } },
    { id: id("ref-cycle"), type: "reference", props: { targetId: id("showcase") } },
  ]),
  { op: "delete", id: id("doomed") },
];

/** Text with `code` between backticks and **bold** between asterisks. */
const rich = (value: string): RichText =>
  value
    .split(/(`[^`]+`|\*\*[^*]+\*\*)/)
    .filter((part) => part !== "")
    .map((part) =>
      part.startsWith("`")
        ? { text: part.slice(1, -1), marks: ["code"] }
        : part.startsWith("**")
          ? { text: part.slice(2, -2), marks: ["bold"] }
          : { text: part },
    );

/** A long read, to judge spacing with: headings of every level, runs of paragraphs, and inline code on wrapped lines. */
const reading: NewBlock[] = (
  [
    ["p", "This page is for judging how text reads: the space between paragraphs, around headings, and between the lines of a long paragraph. It has enough words for every paragraph to wrap at least once, whatever the width of the window."],
    ["p", "A second paragraph follows straight after the first. The two should read as separate thoughts, without looking like separate sections."],
    [1, "Getting started"],
    ["p", "Install the packages with `npm ci`, then start the app with `npm run dev`. It keeps its data in `data/app.sqlite` unless `DATABASE_PATH` says otherwise, and creates the file the first time it runs. Sample pages come from `just seed`, which only adds what's missing, so it's safe to run again."],
    ["p", "Short paragraph."],
    ["p", "Another short one, with `inline code` in it."],
    [2, "Configuration"],
    ["p", "Settings are read from the environment. `TIME_ZONE` decides when a chore is due, `SECRET_KEY` encrypts the agents' tokens, and `CONTENT_PATH` is where uploaded images go. When `SECRET_KEY` is missing, tokens can still be created with `just account agent <name>`, but Settings can't show them again afterwards."],
    ["p", "**Inline code on every line** is the hard case: `loadTree(rootId)` reads a page, `apply(batch)` changes it, `listRootPages()` finds the top level, `getChildren(id)` goes one level down, `treeVersion(tree)` tells whether anything changed, and `createServices()` puts all of them together. None of these boxes should touch the words above or below them."],
    [3, "Where settings live"],
    ["p", "A third-level heading sits closer to its text than to the paragraph before it, so it's clear which one it belongs to."],
    [3, "A heading with `code` in it"],
    ["p", "The box around the code should fit the heading's line as well as it fits a paragraph's."],
    [2, "A heading right after another"],
    [3, "With nothing between them"],
    ["p", "Two headings in a row shouldn't leave a hole in the page."],
    [1, "Lists between paragraphs"],
    ["p", "A paragraph introducing a list:"],
    ["ul", "The first item, short"],
    ["ul", "The second item, long enough to wrap onto another line so the space inside an item can be compared with the space between items, with `code` in it"],
    ["ul", "The third item"],
    ["p", "And a paragraph after it, followed by steps:"],
    ["ol", "Run `npm run typecheck`"],
    ["ol", "Run `npm test`"],
    ["ol", "Run `npm run build`"],
    [4, "A fourth-level heading"],
    ["p", "Deeper headings are for long pages. They still need some room above them."],
    [5, "A fifth-level heading"],
    ["p", "Text under the fifth level."],
    [6, "A sixth-level heading"],
    ["p", "Text under the sixth level, and the end of the page."],
  ] as [number | "p" | "ul" | "ol", string][]
).map(([kind, value], index) => ({
  id: id(`reading-${index}`),
  content: rich(value),
  ...(typeof kind === "number"
    ? { type: "heading", props: { level: kind } }
    : { type: kind === "p" ? "paragraph" : kind === "ul" ? "bulleted_list_item" : "numbered_list_item" }),
}));

/** The sample project: tasks of every kind and state, chores, comments and library documents. */
function seedProject(services: AppServices) {
  const projectId = "seed-project";
  const project = services.projects.create({ id: projectId, title: "Notion task manager" });
  const uid = () => crypto.randomUUID();
  const task = (kind: TaskKind, title: string, extra: Partial<CreateTaskInput> = {}) =>
    services.tasks.create({ id: uid(), projectId, kind, title, ...extra });
  const go = (taskId: string, ...names: string[]) => names.forEach((name) => services.tasks.transition(taskId, name));
  const agent = { kind: "agent", name: "builder" } as const;

  // Home page content.
  services.blocks.apply(
    children(project.homePageId, [
      { id: uid(), type: "paragraph", content: text("A Notion-style task manager: projects, tasks with lifecycles, and a knowledge library.") },
      { id: uid(), type: "todo", props: { checked: true }, content: text("Block model and projects") },
      { id: uid(), type: "todo", props: { checked: false }, content: text("Block editor") },
    ]),
  );

  // Knowledge library.
  const architecture = uid();
  services.blocks.apply(
    children(project.libraryRootId, [
      {
        id: architecture,
        type: "page",
        content: text("Architecture"),
        children: [
          { id: uid(), type: "paragraph", content: text("Domain, infrastructure and app layers.") },
          { id: uid(), type: "page", content: text("Persistence") },
          { id: uid(), type: "page", content: text("Unit of work") },
        ],
      },
      { id: uid(), type: "page", content: text("Conventions") },
    ]),
  );

  // Explorations: open, tombstoned, and one promoted to work.
  task("exploration", "Keyboard navigation between blocks");
  go(task("exploration", "Real-time collaboration").id, "tombstone");
  const editor = task("exploration", "Block editor library");
  services.tasks.transition(editor.id, "promote", { input: { workId: uid(), title: "Integrate the block editor" } });

  // Work in each state.
  go(task("work", "Project screens").id, "start");
  const oauth = task("work", "Sign in with OAuth");
  go(oauth.id, "start");
  services.tasks.transition(oauth.id, "return", {
    actor: agent,
    input: { reason: "The OAuth provider hasn't been chosen yet." },
  });
  const done = task("work", "Dashboard");
  go(done.id, "start", "complete");
  go(task("work", "Board view").id, "cancel");
  task("work", "Search");
  services.comments.add({
    id: uid(),
    taskId: oauth.id,
    blocks: [{ id: uid(), type: "paragraph", content: text("Leaning towards GitHub as the first provider.") }],
  });

  // An update iterating on the done work.
  task("update", "Dashboard: show overdue chores first", { iteratesOn: done.id });

  // Chores: recurring, overdue, marked urgent, and unscheduled.
  task("chore", "Update dependencies", {
    attributes: { schedule: { type: "frequency", every: "weekly", weekday: 1, time: "09:00" } },
  });
  task("chore", "Renew the TLS certificate", { attributes: { schedule: { type: "date", date: "2026-01-15", time: "09:00" } } });
  task("chore", "Fix the failing nightly build", { attributes: { urgency: "urgent" } });
  task("chore", "Tidy the knowledge library");
}

/** A page long enough to scroll, with suggestions from two agents under different headings. */
function seedSuggestions(services: AppServices) {
  const pageId = id("suggestions");
  const line = "Each section has a few lines, so the page scrolls and its suggestions are spread out. They can be approved, rejected or sent back like any other.";
  const sections: [name: string, level: number, first: string][] = [
    ["Goals", 1, "Keep every page readable without the app."],
    ["Who it's for", 2, "One person, on one computer."],
    ["Data model", 1, "A page is a tree of blocks."],
    ["Stable IDs", 2, "A block keeps its ID when it moves."],
    ["Naming", 3, "Names are lower case."],
    ["Risks", 1, "The export might lose colours."],
    ["Open questions", 1, "Which format comes first?"],
  ];
  const block = (name: string, part: string) => id(`suggestions-${name.toLowerCase().replace(/\W+/g, "-")}-${part}`);
  const content = sections.flatMap(([name, level, first]): NewBlock[] => [
    { id: block(name, "heading"), type: "heading", props: { level }, content: text(name) },
    { id: block(name, "first"), type: "paragraph", content: text(first) },
    ...Array.from({ length: 5 }, (_, i): NewBlock => ({ id: block(name, `line-${i}`), type: "paragraph", content: text(line) })),
  ]);
  const afterId = services.blocks.listRootPages().at(-1)?.id ?? null;
  services.blocks.apply([
    { op: "insert", block: { id: pageId, type: "page", content: text("Suggestions") }, parentId: null, afterId },
    ...children(pageId, content),
  ]);

  const paragraph = (value: string) => [{ id: crypto.randomUUID(), type: "paragraph" as const, content: text(value) }];
  const suggest = services.suggestions.suggest.bind(services.suggestions);
  suggest({
    pageId,
    author: "builder",
    action: "replace",
    targetId: block("Goals", "first"),
    blocks: paragraph("Keep every page readable without the app, as plain Markdown files."),
    note: "Says how.",
  });
  suggest({ pageId, author: "critic", action: "insert", afterId: block("Data model", "line-1"), blocks: paragraph("A table is a block too, with its rows and cells inside it.") });
  suggest({ pageId, author: "builder", action: "insert", afterId: block("Naming", "first"), blocks: paragraph("Except for people's names.") });
  suggest({ pageId, author: "critic", action: "delete", targetId: block("Risks", "first"), note: "Fixed last week." });
  suggest({ pageId, author: "critic", action: "insert", afterId: block("Risks", "line-3"), blocks: paragraph("Large images make exports slow.") });
}

/** Fixed IDs whose first 8 characters differ, as agents use those. */
export const HISTORY = {
  work: "5eed0001-0000-4000-8000-000000000001",
  chore: "5eed0002-0000-4000-8000-000000000002",
  exploration: "5eed0003-0000-4000-8000-000000000003",
  promoted: "5eed0004-0000-4000-8000-000000000004",
};

/**
 * Tasks with a history of every sort of entry, spread over the last days when
 * `setTime` moves the services' clock: a work task two agents and the human
 * worked on, a recurring chore, and an exploration promoted to work.
 */
function seedHistory(services: AppServices, setTime: (at: string | undefined) => void) {
  const { tasks, comments, suggestions, chores, tags } = services;
  const projectId = "seed-project";
  const builder = { kind: "agent", name: "builder" } as const;
  const planner = { kind: "agent", name: "planner" } as const;
  const paragraph = (value: string) => ({ id: crypto.randomUUID(), type: "paragraph" as const, content: text(value) });
  const start = Date.now();
  const hoursAgo = (hours: number) => setTime(new Date(start - hours * 3_600_000).toISOString());
  const { work, chore, exploration, promoted } = HISTORY;

  hoursAgo(96);
  tasks.create({ id: exploration, projectId, kind: "exploration", title: "Getting content out of the app", actor: planner });
  hoursAgo(95);
  comments.add({ id: crypto.randomUUID(), taskId: exploration, kind: "finding", author: planner, blocks: [paragraph("Every block type already converts to Markdown for agents.")] });

  hoursAgo(80);
  tasks.create({ id: work, projectId, kind: "work", title: "Export", actor: planner });
  const { bodyPageId } = tasks.get(work)!;
  hoursAgo(78);
  tasks.editBody(work, [{ op: "update", id: bodyPageId, content: text("Export pages as Markdown") }]);
  hoursAgo(77);
  const goal = paragraph("A button on every page that downloads it as a Markdown file.");
  tasks.editBody(work, [{ op: "insert", block: goal, parentId: bodyPageId }]);
  tags.change(bodyPageId, { add: ["export"] });
  tasks.addReference(work, { kind: "task", id: exploration });
  hoursAgo(54);
  tasks.transition(work, "start", { actor: builder });
  hoursAgo(53);
  tasks.transition(work, "return", { actor: builder, input: { reason: "Should images be included, or only linked?" } });
  hoursAgo(50);
  const answer = crypto.randomUUID();
  const reply = paragraph("Only linked.");
  comments.add({ id: answer, taskId: work, blocks: [reply] });
  hoursAgo(49);
  comments.edit(answer, [{ op: "update", id: reply.id, content: text("Only linked, with their full address.") }]);
  hoursAgo(30);
  tasks.transition(work, "start", { actor: builder });
  hoursAgo(29);
  const suggestion = suggestions.suggest({ pageId: bodyPageId, author: builder.name, action: "insert", afterId: goal.id, blocks: [paragraph("Images are linked.")] });
  hoursAgo(28);
  suggestions.requestChanges(suggestion.id, "Say that the link has the full address");
  hoursAgo(27);
  suggestions.revise({ id: suggestion.id, author: builder.name, blocks: [paragraph("Images are linked with their full address.")] });
  hoursAgo(26);
  suggestions.approve(suggestion.id);
  hoursAgo(5);
  comments.add({ id: crypto.randomUUID(), taskId: work, author: builder, blocks: [paragraph("Downloads work; tables are next.")] });

  hoursAgo(72);
  tasks.create({ id: chore, projectId, kind: "chore", title: "Check the backups", actor: planner });
  hoursAgo(71);
  chores.setSchedule(chore, { type: "frequency", every: "weekly", weekday: 5, time: "16:00" });
  hoursAgo(48);
  chores.setUrgency(chore, "urgent");
  hoursAgo(47);
  tasks.transition(chore, "complete", { actor: builder, input: { next: true } });

  hoursAgo(24);
  tasks.transition(exploration, "promote", { input: { workId: promoted, title: "Import Markdown files" } });
  setTime(undefined);
}

/** Adds a page at the end of the workspace. */
function addPage(services: AppServices, pageId: string, title: string, blocks: NewBlock[]) {
  const afterId = services.blocks.listRootPages().at(-1)?.id ?? null;
  services.blocks.apply([{ op: "insert", block: { id: pageId, type: "page", content: text(title) }, parentId: null, afterId }, ...children(pageId, blocks)]);
}

/** Tables, callouts, and an uploaded image large enough to zoom. */
async function seedMedia(services: AppServices) {
  const { id: contentId } = await services.content.put(demoImage(), "image/png");
  const image: NewBlock = { id: crypto.randomUUID(), type: "image", props: { contentId, alt: "A grid of squares with thin lines" } };
  addPage(services, id("media"), "Tables, callouts and images", [...blocksOf(services, MEDIA_PAGE), image]);
}

function seedMentions(services: AppServices) {
  addPage(services, id("mentions"), "Mentions and tags", blocksOf(services, mentionsPage(HISTORY.work, id("welcome"))));
  services.tags.change(id("mentions"), { add: ["how-to", "demo"] });
}

const TEMPLATES = [
  {
    id: id("template-bug"),
    input: { name: "Bug", appliesTo: "work", titlePrefix: "[Bug]" },
    body: "## Steps to reproduce\n\n1. \n\n## Expected\n\n## What happens instead\n",
  },
  {
    id: id("template-meeting"),
    input: { name: "Meeting notes", appliesTo: "page" },
    body: "## Who was there\n\n## Decisions\n\n## To do\n\n- [ ] \n",
  },
];

function seedTemplates(services: AppServices) {
  for (const { id: templateId, input, body } of TEMPLATES) {
    if (services.templates.get(templateId)) continue;
    const { bodyPageId } = services.templates.create(templateId, input);
    services.blocks.apply(children(bodyPageId, blocksOf(services, body)));
  }
}

/** A second project, so there's somewhere to move tasks: one of its tasks belongs in the sample project. */
function seedSecondProject(services: AppServices) {
  const projectId = "seed-garden";
  services.projects.create({ id: projectId, title: "Garden" });
  const task = (kind: TaskKind, title: string, extra: Partial<CreateTaskInput> = {}) =>
    services.tasks.create({ id: crypto.randomUUID(), projectId, kind, title, ...extra });
  task("work", "Build a raised bed");
  task("chore", "Water the plants", { attributes: { schedule: { type: "interval", amount: 2, unit: "days" } } });
  const misplaced = task("exploration", "Show diagrams side by side (in the wrong project)");
  services.tasks.transition(misplaced.id, "promote", { input: { workId: crypto.randomUUID(), title: "Diagrams side by side (in the wrong project)" } });
}

/**
 * Seeds each part of the sample data that's missing, and returns the names of
 * those it added. `setTime` sets the services' clock, `undefined` back to the
 * real time.
 */
export async function seed(services: AppServices, setTime: (at: string | undefined) => void = () => {}): Promise<string[]> {
  const noPage = (name: string) => !services.blocks.getBlock(id(name));
  const parts: [name: string, missing: () => boolean, add: () => void | Promise<void>][] = [
    ["Welcome and Block showcase", () => noPage("welcome"), () => services.blocks.apply([...welcome, ...showcase])],
    ["Long read", () => noPage("reading"), () => addPage(services, id("reading"), "Long read", reading)],
    ["Suggestions", () => noPage("suggestions"), () => seedSuggestions(services)],
    ["the sample project", () => !services.projects.get("seed-project"), () => seedProject(services)],
    ["tasks with a history", () => !Object.values(HISTORY).some((taskId) => services.tasks.get(taskId)), () => seedHistory(services, setTime)],
    ["Code, diffs and diagrams", () => noPage("code"), () => addPage(services, id("code"), "Code, diffs and diagrams", blocksOf(services, CODE_PAGE))],
    ["Tables, callouts and images", () => noPage("media"), () => seedMedia(services)],
    ["Mentions and tags", () => noPage("mentions"), () => seedMentions(services)],
    ["templates", () => TEMPLATES.some((template) => !services.templates.get(template.id)), () => seedTemplates(services)],
    ["a second project", () => !services.projects.get("seed-garden"), () => seedSecondProject(services)],
  ];
  const added: string[] = [];
  for (const [name, missing, add] of parts) {
    if (!missing()) continue;
    await add();
    added.push(name);
  }
  return added;
}
