import {
  Alert,
  Button,
  Chip,
  createAppTheme,
  Dialog,
  HoverCard,
  Icon,
  ImageViewer,
  InlineCommandMenu,
  Stack,
  TextField,
  Typography,
} from "@wildchild/design-system";
import type { CSSProperties, ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useBlocker, useNavigate, useRevalidator } from "react-router";

import { fromMarkdown, type MarkdownReader, type MarkdownWriter, toMarkdown } from "~/domain/blocks/markdown";
import type { ImageProps, Operation } from "~/domain/blocks/types";
import { behaviorOf, matchSlashCommands, SLASH_COMMANDS, type SlashCommand, type TypeChange } from "~/editor/block-types";
import { canTurnInto } from "~/editor/commands";
import { Editor } from "~/editor/editor";
import {
  arrowOrder,
  caret,
  caretOrder,
  documentOrder,
  type EditorState,
  getBlock,
  isCollapsed,
  type Point,
  selectableOrder,
  type Selection,
  stateFromTree,
  type TextRange,
} from "~/editor/editor-state";
import type { CommentBlockInput } from "~/domain/comments/types";
import { linkAt, linkRangeAt, nextCharacter, plain, previousCharacter, slice } from "~/editor/rich-text";
import { type SaveStatus, SaveQueue, type SendResult } from "~/editor/save-queue";
import { blockTrees, selectedTrees } from "~/editor/clipboard";
import { verticalNeighbour } from "~/editor/tables";
import { Vim, type VimLayout, type VimMode } from "~/editor/vim";
import { lastCharacter } from "~/editor/vim-motions";
import { headingAnchor, headingsOf } from "~/editor/outline";
import { countBySection, stepFrom, suggestionAnchor, suggestionCount, suggestionOrder } from "~/editor/suggestion-marks";

import { SUGGESTION_LABELS, SuggestionsContext } from "../blocks/block-view";
import { dialogOpen, JumpToHeading, PageOutline } from "../components/page-outline";
import { postSuggestionDecision } from "../components/request-changes-dialog";
import { type BadgeView, SuggestionBadgesContext } from "../components/suggestion-badge";
import { MentionTargetsContext } from "../blocks/rich-text";
import type { MentionTargets } from "../blocks/view-model";
import type { EditablePage } from "../lib/page-edit.server";
import { useThemeMode } from "../theme-mode";
import { useVimSetting } from "../vim-setting";
import {
  caretOnEdgeLine,
  caretRect,
  charRect,
  offsetOf,
  editableOf,
  offsetAtX,
  offsetOnEdgeLine,
  pointAt,
  readRange,
  readSelection,
  rectAt,
  renderRichText,
  textOf,
  writeRange,
  writeSelection,
} from "./dom-caret";
import { APP_FORMAT, htmlToMarkdown } from "./clipboard";
import { dragBlocks } from "./block-drag";
import { type BarType, FormatBar, formatBarFor } from "./format-bar";
import { VimHelp } from "./vim-help";
import {
  BlockSelectionContext,
  EditableText,
  EditorBlocks,
  type HandleActions,
  type HandleMenuItem,
  ImageSourceContext,
} from "./editor-blocks";
import { IMAGE_ACCEPT, imageFiles, uploadImages } from "./upload";
import { withBase, withoutBase } from "../lib/base-path";
import { trackOwnSave } from "../lib/live-refresh";

const SLASH_MENU_ID = "slash-menu";

/** Cmd/Ctrl+Shift+0–8 turn blocks into these, by the digit's key code (Shift turns the digit into a symbol that differs by layout). */
const TURN_INTO_KEYS: Readonly<Record<string, string>> = {
  Digit0: "text",
  Digit1: "heading-1",
  Digit2: "heading-2",
  Digit3: "heading-3",
  Digit4: "todo",
  Digit5: "bulleted",
  Digit6: "numbered",
  Digit7: "toggle",
  Digit8: "code",
};

/** The types "Turn into" offers: the slash menu's type changes, in its order. */
const TURN_INTO = SLASH_COMMANDS.flatMap((command) =>
  typeof command.action === "object" ? [{ value: command.value, label: command.label, action: command.action }] : [],
);

const VIM_MODE_LABEL: Record<VimMode, string> = { normal: "NORMAL", insert: "INSERT", visual: "VISUAL" };

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: "Saved",
  pending: "Saving…",
  saving: "Saving…",
  retrying: "Couldn't save, retrying…",
  failed: "Couldn't save",
};

/** Sends one batch to the edit endpoint. Refusals don't retry; network problems do. */
async function sendBatch(page: EditablePage, batch: Operation[]): Promise<SendResult & { version?: string; seq?: number }> {
  // The change event for this save mustn't refresh the screen, even when it arrives before the answer.
  const saved = trackOwnSave();
  try {
    const response = await fetch(withBase("/api/edits"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ surface: page.surface, id: page.id, batch }),
    });
    if (response.status === 400 || response.status === 422) {
      saved();
      const body = (await response.json()) as { message?: string };
      return { ok: false, retry: false, message: body.message ?? "The edit was refused" };
    }
    if (!response.ok) return { ok: false, retry: true };
    const body = (await response.json()) as { version: string; seq: number };
    saved(body.seq);
    return { ok: true, version: body.version, seq: body.seq };
  } catch {
    return { ok: false, retry: true };
  } finally {
    saved();
  }
}

/**
 * The open inline menu: the slash menu (`/`, block commands) or the mention menu
 * (`@`, pages). Where its trigger is, where to show it, the highlighted row, and
 * the page of results (with the filter it's for).
 */
type SlashMenu = {
  kind: "command" | "page";
  blockId: string;
  start: number;
  anchor: DOMRect;
  active: string | null;
  page: number;
  query: string;
};

const TRIGGERS = { command: "/", page: "@" } as const;

/** How many commands the slash menu shows per page. */
const SLASH_PAGE_SIZE = 5;
const SLASH_NEXT_PAGE = "next-page";

/** A row of the inline menu: a command, a page to mention, or the row that turns the page. */
type SlashItem = { value: string; label: string; description?: string; command?: SlashCommand; page?: PageMatch };

/**
 * The rows of the slash menu's current page, or `null` when the menu should
 * close. A changed filter starts again from the first page.
 */
/** The text typed after the menu's trigger, or `null` when the caret has left it (the menu should close). */
function menuQuery(editor: Editor, menu: SlashMenu): string | null {
  const block = editor.state.blocks[menu.blockId];
  const { selection } = editor;
  if (!block || selection.blockId !== menu.blockId || selection.focus <= menu.start) return null;
  const value = plain(block.content);
  if (value[menu.start] !== TRIGGERS[menu.kind]) return null;
  return value.slice(menu.start + 1, selection.focus);
}

function slashMatches(
  editor: Editor,
  menu: SlashMenu,
  /** For the mention menu: the pages found for the current query, or `null` while searching. */
  found: readonly PageMatch[] | null = null,
): { query: string; commands: SlashItem[]; page: number; pages: number } | null {
  const query = menuQuery(editor, menu);
  if (query === null) return null;
  const all: SlashItem[] =
    menu.kind === "command"
      ? matchSlashCommands(query, { subPages: editor.subPages }).map((command) => ({
          value: command.value,
          label: command.label,
          description: command.description,
          command,
        }))
      : (found ?? []).map((page) => ({ value: page.id, label: page.title, description: page.place, page }));
  const searching = menu.kind === "page" && found === null;
  if (all.length === 0 && !searching && query.endsWith(" ")) return null;
  const matches = all;
  const rows = (list: SlashItem[]) => list;
  const pages = Math.max(1, Math.ceil(matches.length / SLASH_PAGE_SIZE));
  const page = query === menu.query ? Math.min(menu.page, pages - 1) : 0;
  const shown = rows(matches.slice(page * SLASH_PAGE_SIZE, (page + 1) * SLASH_PAGE_SIZE));
  if (pages === 1) return { query, commands: shown, page, pages };
  const pager = { value: SLASH_NEXT_PAGE, label: `Page ${page + 1} of ${pages}`, description: "Tab next · Shift+Tab back" };
  return { query, commands: [pager, ...shown], page, pages };
}

/** The first command among a page's rows (the page row comes before them). */
const firstCommand = (items: readonly SlashItem[]) => items.find((item) => item.command || item.page)?.value ?? null;

/** The menu turned `step` pages (wrapping around), with its first command highlighted. */
function turnPage(editor: Editor, menu: SlashMenu, step: number, found: readonly PageMatch[] | null): SlashMenu {
  const matches = slashMatches(editor, menu, found);
  if (!matches || matches.pages === 1) return menu;
  const page = (matches.page + step + matches.pages) % matches.pages;
  const turned = { ...menu, page, query: matches.query };
  return { ...turned, active: firstCommand(slashMatches(editor, turned, found)?.commands ?? []) };
}

/** A URL as typed, made absolute: "google.com" becomes "https://google.com"; app paths and other schemes are kept. */
export function normalizeHref(value: string): string {
  const href = value.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("/") || href.startsWith("#")) return href;
  return `https://${href}`;
}

/** A draft's blocks as a comment's content: the root's children, nested. */
export function draftBlocks(state: EditorState): CommentBlockInput[] {
  const toInput = (id: string): CommentBlockInput => {
    const { type, props, content, children } = state.blocks[id]!;
    return { id, type, props, content, ...(children.length > 0 ? { children: children.map(toInput) } : {}) };
  };
  return state.blocks[state.rootId]!.children.map(toInput);
}

/** Links to a page or task of the app. */
const APP_LINK = /^\/(pages|tasks)\/[^/?#]+$/;

/** A page or task to mention or link: the page a mention points at, and the link it opens. */
type PageMatch = { id: string; title: string; place: string; href: string };

/** Pages matching `query`, fetched as the user types (debounced; stale answers are dropped). */
function usePageSearch(query: string | null): PageMatch[] | null {
  const [pages, setPages] = useState<PageMatch[] | null>(null);
  useEffect(() => {
    if (query === null) return setPages(null);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(withBase(`/api/pages?q=${encodeURIComponent(query)}`), { signal: controller.signal })
        .then((response) => response.json() as Promise<{ pages: PageMatch[] }>)
        .then((body) => setPages(body.pages))
        .catch(() => {});
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);
  return pages;
}

/** A link being previewed: its element and whole range in its block, where to show the card, and where it goes. */
type LinkCard = {
  element: HTMLAnchorElement;
  blockId: string;
  start: number;
  end: number;
  href: string;
  rect: DOMRect;
  label: string;
  mention?: boolean;
};

/** Waits before opening a link card and before closing it, so the pointer can travel from the link onto the card. */
function hoverTimers(openMs = 400, closeMs = 200) {
  let opening: ReturnType<typeof setTimeout> | undefined;
  let closing: ReturnType<typeof setTimeout> | undefined;
  return {
    open(run: () => void) {
      clearTimeout(opening);
      opening = setTimeout(run, openMs);
    },
    close(run: () => void) {
      clearTimeout(closing);
      closing = setTimeout(run, closeMs);
    },
    cancelOpen: () => clearTimeout(opening),
    cancelClose: () => clearTimeout(closing),
  };
}

/** How many pages the link dialog suggests at a time. */
const PAGE_SUGGESTIONS = 5;

/**
 * Asks for a link's URL; an empty URL removes the link. Typing `@` lists the
 * workspace's pages instead: choosing one links to it and saves at once.
 */
function LinkDialog({ initial, onDone }: { initial: string; onDone: (href: string | null | undefined) => void }) {
  const [href, setHref] = useState(initial);
  const [active, setActive] = useState(0);
  // A link to an app page or task shows as "@Title", with it highlighted among the suggestions.
  const [linkedId, setLinkedId] = useState<string | null>(null);
  useEffect(() => {
    if (!APP_LINK.test(initial)) return;
    fetch(withBase(`/api/pages?href=${encodeURIComponent(initial)}`))
      .then((response) => response.json() as Promise<{ pages: PageMatch[] }>)
      .then(({ pages }) => {
        const page = pages[0];
        if (!page) return;
        setLinkedId(page.id);
        setHref((current) => (current === initial ? `@${page.title}` : current));
      })
      .catch(() => {});
  }, [initial]);
  const field = useRef<HTMLDivElement>(null);
  // The dialog moves focus into itself when it opens; focus the field just after.
  useEffect(() => {
    const timer = setTimeout(() => field.current?.querySelector("input")?.focus(), 0);
    return () => clearTimeout(timer);
  }, []);

  const query = href.startsWith("@") ? href.slice(1) : null;
  const pages = usePageSearch(query)?.slice(0, PAGE_SUGGESTIONS) ?? [];
  const suggesting = query !== null;
  useEffect(() => {
    const linked = pages.findIndex((page) => page.id === linkedId);
    setActive(linked >= 0 ? linked : 0);
    // Re-highlight when the results change (a new query, or the linked page arriving).
  }, [query, pages.map((page) => page.id).join(","), linkedId]);

  const choose = (page: PageMatch) => onDone(page.href);
  const save = () => {
    if (suggesting) {
      const page = pages[active];
      if (page) choose(page);
      return;
    }
    onDone(href.trim() ? normalizeHref(href) : null);
  };
  // The suggestions sit under the field; measured once when they open (a new rect every render would re-place the menu forever).
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  useLayoutEffect(() => {
    setAnchor(suggesting ? (field.current?.querySelector("input")?.getBoundingClientRect() ?? null) : null);
  }, [suggesting]);

  return (
    <Dialog
      open
      title="Link"
      onClose={() => onDone(undefined)}
      maxWidth="sm"
      fullWidth
      cancelAction={{ label: "Cancel", onClick: () => onDone(undefined) }}
      confirmAction={{
        label: suggesting ? "Link to page" : href.trim() ? "Save link" : "Remove link",
        onClick: save,
        disabled: suggesting && pages.length === 0,
      }}
    >
      <TextField
        ref={field}
        label="URL or @page"
        fullWidth
        value={href}
        onChange={(event) => setHref(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            save();
          } else if (suggesting && (event.key === "ArrowDown" || event.key === "ArrowUp") && pages.length > 0) {
            event.preventDefault();
            setActive((index) => (index + (event.key === "ArrowDown" ? 1 : -1) + pages.length) % pages.length);
          }
        }}
        placeholder="https://"
        helperText={
          suggesting
            ? "Choose a page with ↑ ↓ and Enter."
            : "Enter to save. Type @ to link to a page. Leave empty to remove the link."
        }
      />
      <InlineCommandMenu
        open={suggesting}
        anchorRect={anchor}
        ariaLabel="Pages"
        options={pages.map((page) => ({ value: page.id, label: page.title, description: page.place }))}
        activeValue={pages[active]?.id ?? null}
        onActiveValueChange={(id) =>
          setActive(
            Math.max(
              0,
              pages.findIndex((page) => page.id === id),
            ),
          )
        }
        onSelect={(id) => {
          const page = pages.find((p) => p.id === id);
          if (page) choose(page);
        }}
        emptyText="No page matches"
      />
    </Dialog>
  );
}

type TextDialogProps = {
  title: string;
  label: string;
  helperText: string;
  initial: string;
  /** Gets the text, or `undefined` when cancelled. */
  onDone: (text: string | undefined) => void;
};

/** Asks for one line of text: an image's alt text, a mention's label. */
function TextDialog({ title, label, helperText, initial, onDone }: TextDialogProps) {
  const [value, setValue] = useState(initial);
  const field = useRef<HTMLDivElement>(null);
  // The dialog moves focus into itself when it opens; focus the field just after.
  useEffect(() => {
    const timer = setTimeout(() => field.current?.querySelector("input")?.focus(), 0);
    return () => clearTimeout(timer);
  }, []);
  return (
    <Dialog
      open
      title={title}
      onClose={() => onDone(undefined)}
      maxWidth="sm"
      fullWidth
      cancelAction={{ label: "Cancel", onClick: () => onDone(undefined) }}
      confirmAction={{ label: "Save", onClick: () => onDone(value) }}
    >
      <TextField
        ref={field}
        label={label}
        fullWidth
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            onDone(value);
          }
        }}
        helperText={helperText}
      />
    </Dialog>
  );
}

/**
 * Edits one page's title and blocks. Every edit is applied at once and saved
 * in the background; the page's server data is only re-read when it changed
 * elsewhere and nothing is waiting to be saved.
 */
export function PageEditor({
  page,
  titleVariant = "h1",
  titleGutterBottom = false,
  afterTitle,
  statusSlot,
  draft,
  emptyText = "Empty page. Click to start writing.",
  hideBody = false,
  outline = false,
}: {
  page: EditablePage;
  titleVariant?: "h1" | "h2";
  /** Adds the design-system heading gutter before content placed after the title. */
  titleGutterBottom?: boolean;
  /** Shown between the title and the blocks (a task's state and actions). */
  afterTitle?: ReactNode;
  /** Where to show the saving indicator; at the top right of the editor when not given. */
  statusSlot?: HTMLElement | null;
  /** A draft (a new comment): nothing is saved; the content goes to `onChange`, and Cmd/Ctrl+Enter calls `onSubmit`. */
  draft?: { onChange: (blocks: CommentBlockInput[]) => void; onSubmit: () => void };
  /** What an empty page says. */
  emptyText?: string;
  /** Hides the blocks (another tab is open) without unmounting, so unsaved edits and undo history survive. */
  hideBody?: boolean;
  /** Shows a table of contents with the blocks, and offers "Jump to heading". */
  outline?: boolean;
}) {
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const rootRef = useRef<HTMLDivElement>(null);
  // Links inside editable text are plain elements; they take the design system's link colour from the theme.
  const { mode } = useThemeMode();
  const linkColor = useMemo(() => createAppTheme(mode).palette.primary.main, [mode]);
  const revalidator = useRevalidator();
  const navigate = useNavigate();
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const knownVersion = useRef(page.version);
  // Versions this editor has shown or saved, and the change number of its last save: a re-read older than that save,
  // showing one of them, isn't a change made elsewhere. (A newer one is: deleting what was added brings a version back.)
  const seenVersions = useRef(new Set<string>());
  const savedSeq = useRef(0);
  // Content changed elsewhere arrived while edits were unsaved: re-read once they're saved.
  const missedChange = useRef(false);
  /** Makes the next re-read replace the content, whatever its version. */
  const forgetVersion = () => {
    knownVersion.current = "";
    seenVersions.current.clear();
  };
  const restoreSelection = useRef(false);
  const composing = useRef(false);
  const goalX = useRef<number | null>(null);
  const applySlashRef = useRef<((item: SlashItem) => void) | null>(null);
  const openMenuRef = useRef<((blockId: string, start: number, anchor: DOMRect | null) => void) | null>(null);
  // Titles of mentioned pages: from the server, plus pages mentioned since it loaded.
  const [mentionTargets, setMentionTargets] = useState<MentionTargets>(page.mentions);
  const mentionTargetsRef = useRef(mentionTargets);
  mentionTargetsRef.current = mentionTargets;
  useEffect(() => setMentionTargets((targets) => ({ ...targets, ...page.mentions })), [page.mentions]);
  // The card shown for a hovered link, and the timers that open and close it.
  const [linkCard, setLinkCardState] = useState<LinkCard | null>(null);
  const linkCardRef = useRef<LinkCard | null>(null);
  const setLinkCard = useCallback((card: LinkCard | null) => {
    linkCardRef.current = card;
    setLinkCardState(card);
  }, []);
  const cardTimers = useMemo(() => hoverTimers(), []);
  const pageNames = useMemo(() => new Map<string, string>(), []);
  const [status, setStatus] = useState<SaveStatus>("saved");
  // Vim mode, when turned on: in page and task description editors, not in comments or comment drafts.
  const vimSetting = useVimSetting();
  const vimOn = vimSetting.enabled && !draft && page.surface !== "comment";
  const vimOnRef = useRef(vimOn);
  vimOnRef.current = vimOn;
  const vimRef = useRef<Vim | null>(null);
  const [vimMode, setVimMode] = useState<VimMode>("normal");
  const vimCursorRef = useRef<HTMLDivElement>(null);
  const [vimHelp, setVimHelp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The mention whose label is being edited. */
  const [labelFor, setLabelFor] = useState<{ selection: Selection; label: string } | null>(null);
  const [linkFor, setLinkFor] = useState<{ selection: Selection; href: string } | null>(null);
  // The formatting bar over selected text: where the selection is on screen, and which selection it's for.
  const [formatBar, setFormatBarState] = useState<{ rect: DOMRect; selection: Selection } | null>(null);
  const formatBarRef = useRef<typeof formatBar>(null);
  const setFormatBar = useCallback((next: { rect: DOMRect; selection: Selection } | null) => {
    formatBarRef.current = next;
    setFormatBarState(next);
  }, []);
  const showFormatBarRef = useRef<() => void>(() => {});
  // While a suggestion decision is on its way; then what it did, with Undo until the next edit.
  const [deciding, setDeciding] = useState(false);
  const [decided, setDecided] = useState<{ message: string; undo?: string; failed?: boolean } | null>(null);
  // Images: where uploaded ones load from (the server's list plus this session's uploads), how many are uploading,
  // the files refused, the image whose alt text is being edited, and the block picked images go after.
  const [contentUrls, setContentUrls] = useState<Record<string, string>>(page.contentUrls);
  const contentUrlsRef = useRef(contentUrls);
  contentUrlsRef.current = contentUrls;
  useEffect(() => setContentUrls((urls) => ({ ...urls, ...page.contentUrls })), [page.contentUrls]);
  const imageSource = useCallback(
    (image: ImageProps) => ("url" in image ? image.url : (contentUrls[image.contentId] ?? withBase(`/content/${image.contentId}`))),
    [contentUrls],
  );
  const [uploading, setUploading] = useState(0);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [altFor, setAltFor] = useState<{ id: string; alt: string } | null>(null);
  const [zoomed, setZoomed] = useState<{ src: string; alt: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pickedFor = useRef<string | null>(null);
  // The open slash menu: where its `/` is, where to show it, and the highlighted command.
  const [slash, setSlashState] = useState<SlashMenu | null>(null);
  const slashRef = useRef<SlashMenu | null>(null);
  const setSlash = useCallback((next: SlashMenu | null) => {
    slashRef.current = next;
    setSlashState(next);
  }, []);

  const { editor, queue } = useMemo(() => {
    let editor: Editor;
    // Sub-pages of this page, known so that a batch creating or removing one re-reads the sidebar.
    const subPages = new Set<string>();
    const queue = new SaveQueue({
      send: async (batch) => {
        const result = await sendBatch(page, batch);
        if (result.ok && result.version) {
          seenVersions.current.add(knownVersion.current).add(result.version);
          knownVersion.current = result.version;
          savedSeq.current = result.seq ?? 0;
          // A new title shows in the navigation, lists and breadcrumbs; a new or removed sub-page in the sidebar.
          const changesPages = batch.some(
            (op) =>
              (op.op === "update" && op.id === editor.state.rootId) ||
              (op.op === "insert" && op.block.type === "page") ||
              (op.op === "delete" && subPages.has(op.id)),
          );
          if (changesPages) void revalidator.revalidate();
        }
        return result;
      },
      onStatus: setStatus,
      onRejected: (message) => {
        setError(`${message}. The page was reloaded.`);
        forgetVersion();
        void revalidator.revalidate();
      },
    });
    editor = new Editor(stateFromTree(page.tree), {
      // Sub-pages are made where they can be opened as pages of their own.
      subPages: !draftRef.current && (page.surface === "page" || page.surface === "project"),
      // A draft isn't saved: its content goes to the caller instead.
      onOps: (ops) => {
        for (const op of ops) if (op.op === "insert" && op.block.type === "page") subPages.add(op.block.id);
        // An edit ends the chance to undo the last suggestion decision.
        setDecided(null);
        if (draftRef.current) draftRef.current.onChange(draftBlocks(editor.state));
        else queue.enqueue(ops);
      },
    });
    for (const block of Object.values(editor.state.blocks)) if (block.type === "page") subPages.add(block.id);
    return { editor, queue };
    // One editor per page; newer content from the loader is applied below.
  }, [page.surface, page.id]);

  useEffect(() => () => queue.dispose(), [queue]);

  // Pages for the mention menu, searched as the text after `@` changes.
  const found = usePageSearch(slash?.kind === "page" ? (menuQuery(editor, slash) ?? null) : null);
  const foundRef = useRef(found);
  foundRef.current = found;
  // When results arrive, highlight the first page unless the highlighted one is still there.
  useEffect(() => {
    const menu = slashRef.current;
    if (menu?.kind !== "page") return;
    const rows = slashMatches(editor, menu, found)?.commands ?? [];
    if (!rows.some((row) => row.value === menu.active)) setSlash({ ...menu, active: firstCommand(rows) });
  }, [found, editor, setSlash]);

  /** Opens the card for a link element: its whole range in the block, its rectangle and where it goes. */
  const showLinkCard = useCallback(
    (link: HTMLAnchorElement) => {
      const block = link.closest<HTMLElement>("[data-block-id]");
      if (!block || !link.isConnected) return;
      const blockId = block.dataset.blockId!;
      const mention = link.dataset.mentionPageId !== undefined;
      const start = offsetOf(block, link, 0);
      const range = mention ? { start, end: start + 1, href: link.getAttribute("href") ?? link.href } : linkRangeAt(getBlock(editor.state, blockId).content, start);
      if (!range) return;
      const card: LinkCard = {
        element: link,
        blockId,
        ...range,
        rect: link.getBoundingClientRect(),
        label: withoutBase(link.getAttribute("href") ?? link.href),
        ...(mention ? { mention: true } : {}),
      };
      // Links to app pages and tasks show their title and place, looked up once.
      const path = withoutBase(link.pathname);
      const appPath = link.origin === window.location.origin && APP_LINK.test(path) ? path : undefined;
      if (link.origin === window.location.origin) card.label = appPath ? (pageNames.get(appPath) ?? "…") : path;
      setLinkCard(card);
      if (appPath && !pageNames.has(appPath)) {
        fetch(withBase(`/api/pages?href=${encodeURIComponent(appPath)}`))
          .then((response) => response.json() as Promise<{ pages: PageMatch[] }>)
          .then(({ pages }) => {
            const page = pages[0];
            const name = page ? `${page.title} · ${page.place}` : "A page or task that no longer exists";
            pageNames.set(appPath, name);
            if (linkCardRef.current?.element === link) setLinkCard({ ...linkCardRef.current, label: name });
          })
          .catch(() => {});
      }
    },
    [editor, pageNames, setLinkCard],
  );

  // Content changed elsewhere (another tab, an agent, a task's return): take it when nothing is waiting to be saved.
  useEffect(() => {
    // A version from before this editor's last save (a re-read that started before it) isn't news either.
    if (page.version === knownVersion.current || (page.seq < savedSeq.current && seenVersions.current.has(page.version))) return;
    if (queue.dirty) {
      missedChange.current = true;
      return;
    }
    knownVersion.current = page.version;
    seenVersions.current.clear();
    // With focus in the editor, the caret goes back into its block once the new content is drawn.
    if (rootRef.current?.contains(document.activeElement)) restoreSelection.current = true;
    editor.reset(stateFromTree(page.tree));
  }, [page.version, page.seq, page.tree, editor, queue]);

  // Once the edits that held back a change from elsewhere are saved, re-read the page to show both.
  useEffect(() => {
    if (status !== "saved" || !missedChange.current) return;
    missedChange.current = false;
    forgetVersion();
    void revalidator.revalidate();
  }, [status, revalidator]);

  useSyncExternalStore(
    useCallback((listener) => editor.subscribe(listener), [editor]),
    () => editor.revision,
    () => editor.revision,
  );

  /** Puts the DOM selection and focus where the editor's selection is. */
  /** Uploads image files, then adds those that went up after the block `at`, as one step; refused files are named. */
  const addImages = useCallback(
    async (files: readonly File[], at: string) => {
      if (files.length === 0) return;
      setUploadErrors([]);
      setUploading((count) => count + files.length);
      const { uploaded, errors } = await uploadImages(files);
      setUploading((count) => count - files.length);
      setUploadErrors(errors);
      if (uploaded.length === 0) return;
      setContentUrls((urls) => ({ ...urls, ...Object.fromEntries(uploaded.map(({ id, url }) => [id, url])) }));
      restoreSelection.current = true;
      editor.insertImages(
        at,
        uploaded.map(({ id }) => ({ contentId: id, alt: "" })),
      );
    },
    [editor],
  );
  const addImagesRef = useRef(addImages);
  addImagesRef.current = addImages;

  const placeSelection = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    if (editor.blocks) {
      // Selected blocks show no caret: keys go to the editor itself.
      window.getSelection()?.removeAllRanges();
      root.focus({ preventScroll: true });
    } else if (editor.range) writeRange(root, editor.range);
    else writeSelection(root, editor.selection);
  }, [editor]);

  // A page opened with an empty title and no blocks (such as a new sub-page) starts with the caret in its title.
  useEffect(() => {
    const root = editor.state.blocks[editor.state.rootId]!;
    if (!page.title || plain(root.content) !== "" || root.children.length > 0 || !rootRef.current) return;
    editor.setSelection(caret(root.id, 0));
    writeSelection(rootRef.current, editor.selection);
  }, [editor, page.title]);

  // After an edit, put the caret where the editor says (block content is drawn first, in child effects).
  useLayoutEffect(() => {
    if (!restoreSelection.current) return;
    restoreSelection.current = false;
    placeSelection();
  });

  // ----- Table of contents -----

  /** Puts a heading at the top of the window, marks it for a moment, and puts the caret at its end. */
  const goToHeading = useCallback(
    (id: string) => {
      const element = document.getElementById(headingAnchor(id));
      const block = editor.state.blocks[id];
      if (!element || !block) return;
      // On a touch screen the caret would open the keyboard over the text.
      if (!window.matchMedia("(pointer: coarse)").matches) {
        editor.setSelection(caret(id, plain(block.content).length));
        placeSelection();
      }
      element.scrollIntoView({ block: "start" });
      element.animate([{ backgroundColor: "rgba(127, 127, 127, 0.3)" }, { backgroundColor: "transparent" }], 1200);
    },
    [editor, placeSelection],
  );

  // ----- Vim mode's cursor -----

  // Turning Vim mode on starts in Normal mode.
  useEffect(() => {
    if (vimOn) vimRef.current?.toNormal();
  }, [vimOn]);

  /** In Normal mode, draws the block cursor over the character at the caret while the caret is in a block. */
  const placeVimCursor = useCallback(() => {
    const cursor = vimCursorRef.current;
    const root = rootRef.current;
    if (!cursor || !root) return;
    const { selection } = editor;
    const element = selection.blockId === editor.state.rootId ? null : editableOf(root, selection.blockId);
    const focused = element !== null && element.contains(document.activeElement);
    if (!focused || vimRef.current?.mode !== "normal" || editor.blocks || editor.range) {
      cursor.style.display = "none";
      return;
    }
    const value = plain(getBlock(editor.state, selection.blockId).content);
    const offset = Math.min(selection.focus, lastCharacter(value));
    const char = value.length > 0 && value[offset] !== "\n" ? charRect(element, offset) : null;
    let box: { left: number; top: number; width: number; height: number };
    if (char) box = char;
    else {
      // An empty line or block: a box of about a character's width where the caret would be.
      const style = getComputedStyle(element);
      const caretAt = rectAt(element, offset);
      const bounds = element.getBoundingClientRect();
      const height = caretAt?.height || parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.5;
      box = {
        left: caretAt?.left ?? bounds.left + parseFloat(style.paddingLeft),
        top: caretAt?.top ?? bounds.top + parseFloat(style.paddingTop),
        width: parseFloat(style.fontSize) * 0.6,
        height,
      };
    }
    Object.assign(cursor.style, {
      display: "block",
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
    });
  }, [editor]);

  useLayoutEffect(() => placeVimCursor());

  useEffect(() => {
    if (!vimOn) return;
    const root = rootRef.current;
    document.addEventListener("selectionchange", placeVimCursor);
    window.addEventListener("scroll", placeVimCursor, true);
    window.addEventListener("resize", placeVimCursor);
    root?.addEventListener("focusin", placeVimCursor);
    root?.addEventListener("focusout", placeVimCursor);
    return () => {
      document.removeEventListener("selectionchange", placeVimCursor);
      window.removeEventListener("scroll", placeVimCursor, true);
      window.removeEventListener("resize", placeVimCursor);
      root?.removeEventListener("focusin", placeVimCursor);
      root?.removeEventListener("focusout", placeVimCursor);
    };
  }, [vimOn, placeVimCursor]);

  // ----- Suggestions -----

  /** Sends a decision once every edit is saved, then takes the page as the server has it. */
  const sendDecision = useCallback(
    async (body: Record<string, string>) => {
      setDeciding(true);
      queue.flush();
      await queue.idle();
      const result = await postSuggestionDecision(body);
      forgetVersion();
      await revalidator.revalidate();
      setDeciding(false);
      setDecided(
        result.ok
          ? { message: result.message, ...(result.undo ? { undo: result.undo } : {}) }
          : { message: result.message, failed: true },
      );
    },
    [queue, revalidator],
  );
  // Feedback for an agent: a refusal stays in its dialog, so only a sent one reloads the page.
  const requestChanges = useCallback(
    async (id: string, text: string) => {
      queue.flush();
      await queue.idle();
      const result = await postSuggestionDecision({ intent: "request-changes", id, text });
      if (result.ok) {
        forgetVersion();
        await revalidator.revalidate();
      }
      return result;
    },
    [queue, revalidator],
  );
  const suggestions = useMemo(() => {
    const views = Object.values(page.suggestions);
    return {
      views,
      byId: page.suggestions,
      removing: new Set(views.flatMap((s) => (s.targetId ? [s.targetId] : []))),
      decide: (intent: "approve" | "reject", id: string) => void sendDecision({ intent, id }),
      requestChanges,
    };
  }, [page.suggestions, sendDecision, requestChanges]);

  /** The suggestion last gone to, and where that left the page. */
  const lastSuggestion = useRef<{ id: string; scrollY: number } | null>(null);
  // Said to screen readers, as going to one only scrolls.
  const [announced, setAnnounced] = useState("");

  /** Puts a suggestion, or the block it's about, below the review bar and marks both for a moment. Opens the toggles around it. */
  const goToSuggestion = useCallback(
    (id: string) => {
      const root = rootRef.current;
      if (!root || !editor.state.blocks[id]) return;
      const closedAround: string[] = [];
      for (let at = getBlock(editor.state, id).parentId; at !== null; at = getBlock(editor.state, at).parentId) {
        if (editor.closed.has(at)) closedAround.push(at);
      }
      if (closedAround.length > 0) flushSync(() => closedAround.forEach((toggle) => editor.toggleOpen(toggle)));

      const elementOf = (blockId: string) => root.querySelector<HTMLElement>(`[data-block="${CSS.escape(blockId)}"]`);
      const anchor = suggestionAnchor(editor.state, id);
      elementOf(anchor)?.scrollIntoView({ block: "start" });
      const color = getComputedStyle(root).getPropertyValue("--ds-warning").trim();
      for (const blockId of new Set([anchor, id])) {
        elementOf(blockId)?.animate(
          [
            { outline: `3px solid ${color}`, outlineOffset: "0px" },
            { outline: `3px solid ${color}`, outlineOffset: "0px", offset: 0.6 },
            { outline: "3px solid transparent", outlineOffset: "0px" },
          ],
          1600,
        );
      }
      lastSuggestion.current = { id, scrollY: window.scrollY };
      const order = suggestionOrder(editor.state);
      const view = suggestions.byId[id];
      if (view) setAnnounced(`Suggestion ${order.indexOf(id) + 1} of ${order.length}, ${view.author}: ${SUGGESTION_LABELS[view.action]}`);
    },
    [editor, suggestions.byId],
  );

  /** Goes to the next or previous suggestion from where the page is, or from the last one gone to if it hasn't scrolled since. */
  const stepSuggestion = useCallback(
    (direction: 1 | -1) => {
      const root = rootRef.current;
      const order = suggestionOrder(editor.state);
      if (!root || order.length === 0) return;
      const last = lastSuggestion.current;
      // At the page's end several can't get as high as the bar, so their places don't tell which was gone to.
      const from = last && Math.abs(window.scrollY - last.scrollY) <= 2 ? order.indexOf(last.id) : -1;
      if (from >= 0) return goToSuggestion(order[(from + direction + order.length) % order.length]!);
      let line = 0;
      const tops = order.map((id) => {
        // Inside a closed toggle, it's where the toggle is.
        for (let at: string | null = suggestionAnchor(editor.state, id); at !== null; at = getBlock(editor.state, at).parentId) {
          const element = root.querySelector<HTMLElement>(`[data-block="${CSS.escape(at)}"]`);
          if (!element) continue;
          line = parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
          return element.getBoundingClientRect().top;
        }
        return Infinity;
      });
      goToSuggestion(order[stepFrom(tops, line, direction)]!);
    },
    [editor, goToSuggestion],
  );

  const reviewing = suggestions.views.length > 0 && !hideBody;
  const reviewBarRef = useRef<HTMLDivElement>(null);
  // The bar stays below the top bar, so what's gone to stops under it, however many lines it takes.
  useLayoutEffect(() => {
    const bar = reviewBarRef.current;
    const root = rootRef.current;
    if (!reviewing || !bar || !root) return;
    const measure = () => root.style.setProperty("--review-bar", `${bar.offsetHeight}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--review-bar");
    };
  }, [reviewing]);

  // Cmd+Alt+] and Cmd+Alt+[ (Ctrl elsewhere), before the editor and Vim mode see them.
  useEffect(() => {
    if (!reviewing || page.surface === "comment") return;
    const onKeyDown = (event: KeyboardEvent) => {
      const direction = event.code === "BracketRight" ? 1 : event.code === "BracketLeft" ? -1 : 0;
      // AltGr counts as Ctrl+Alt on some keyboards, where it types characters.
      if (!direction || !(event.metaKey || event.ctrlKey) || !event.altKey || event.shiftKey || event.getModifierState("AltGraph")) return;
      event.preventDefault();
      event.stopPropagation();
      if (!dialogOpen()) stepSuggestion(direction);
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [reviewing, page.surface, stepSuggestion]);

  // ----- Leaving with unsaved edits -----

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => queue.dirty && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    queue.flush();
    if (status === "saved") blocker.proceed();
  }, [blocker, status, queue]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!queue.dirty) return;
      queue.flush();
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [queue]);

  // ----- Input -----

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    /**
     * Whether Vim mode is in Normal or Visual for an event's block (the caret's
     * block without one): the title keeps its usual keys.
     */
    const vimTakes = (target: EventTarget | null): boolean => {
      const vim = vimOnRef.current ? vimRef.current : null;
      if (!vim || vim.mode === "insert") return false;
      const element = target instanceof Element ? target.closest<HTMLElement>("[data-block-id]") : null;
      return (element?.dataset.blockId ?? editor.selection.blockId) !== editor.state.rootId;
    };

    /** Takes the DOM selection into the editor: text across blocks, or the caret or text in one block. */
    const sync = (): Selection | null => {
      const range = readRange(editor.state.rootId);
      if (range && root.contains(editableOf(root, range.anchor.blockId)) && root.contains(editableOf(root, range.focus.blockId))) {
        editor.setRange(range);
        return editor.selection;
      }
      const selection = readSelection();
      if (selection && root.contains(editableOf(root, selection.blockId))) editor.setSelection(selection);
      return selection;
    };
    const edited = () => {
      restoreSelection.current = true;
      goalX.current = null;
    };

    /** Keeps the slash menu in step with the text: closes it, or keeps its highlight on a match. */
    const refreshSlash = () => {
      const menu = slashRef.current;
      if (!menu) return;
      const matches = slashMatches(editor, menu, foundRef.current);
      if (!matches) return setSlash(null);
      const active = matches.commands.some((c) => c.value === menu.active) ? menu.active : firstCommand(matches.commands);
      if (active !== menu.active || matches.page !== menu.page || matches.query !== menu.query) {
        setSlash({ ...menu, active, page: matches.page, query: matches.query });
      }
    };

    /** Applies a command, or for the page row turns to the next page. */
    const applySlash = (item: SlashItem) => {
      const menu = slashRef.current;
      if (!menu) return;
      if (item.page) {
        const { id, title, href } = item.page;
        setSlash(null);
        setMentionTargets((targets) => ({ ...targets, [id]: { title, href } }));
        editor.mention(menu.start, id);
        edited();
        return;
      }
      if (!item.command) {
        setSlash(turnPage(editor, menu, 1, foundRef.current));
        return;
      }
      setSlash(null);
      if (item.command.action === "image") {
        // The `/image` text goes now; the picked images go after this block once uploaded. Cancelling leaves it as is.
        editor.slash(menu.start, item.command);
        edited();
        pickedFor.current = editor.selection.blockId;
        fileInputRef.current?.click();
        return;
      }
      const created = editor.slash(menu.start, item.command);
      if (!created) {
        edited();
        return;
      }
      // A new sub-page opens once the edit creating it is saved (if it can't be, the page stays here with the error).
      // Meanwhile nothing here holds the caret: typing would go to this page (its title, when the block was the only
      // one) and be lost as it closes. The new page's title takes the caret when it opens.
      (document.activeElement as HTMLElement | null)?.blur();
      queue.flush();
      void queue.idle().then(() => {
        if (!queue.dirty) void navigateRef.current(`/pages/${created}`);
        else writeSelection(root, editor.selection);
      });
    };

    /**
     * Opens the inline menu for a `/` (commands) or `@` (pages) just typed at
     * `start`, if it's at the start of a text block or after a space.
     */
    const openMenuAt = (blockId: string, start: number, anchor: DOMRect | null, anywhere = false) => {
      const block = editor.state.blocks[blockId];
      if (!block || block.id === editor.state.rootId || !behaviorOf(block.type).text) return;
      const text = plain(block.content);
      const trigger = text[start];
      const previous = text[start - 1];
      // Vim's leader opens the menus anywhere; typed, they open at a word's start.
      if ((trigger !== "/" && trigger !== "@") || (!anywhere && previous !== undefined && !/\s/.test(previous))) return;
      // Code is plain text: no menus. A table cell can mention pages but not change type.
      if (block.type === "code" || (block.type === "table_cell" && trigger === "/")) return;
      setSlash({
        kind: trigger === "/" ? "command" : "page",
        blockId,
        start,
        anchor: anchor ?? caretRect() ?? editableOf(root, blockId)!.getBoundingClientRect(),
        active: trigger === "/" ? "text" : null,
        page: 0,
        query: "",
      });
    };

    // ----- The formatting bar -----

    /** Shows the bar over the selection when it's one block's text that marks apply to; hides it otherwise. */
    const showFormatBar = () => {
      // The selection may have changed since the last selectionchange was handled (a double-click's word, say).
      if (!composing.current && !dragRange && !editor.blocks) sync();
      const selection = window.getSelection();
      const ok =
        !editor.range && !editor.blocks && !composing.current && !vimTakes(null) && formatBarFor(editor.state, editor.selection);
      const rect = ok && selection && selection.rangeCount > 0 ? selection.getRangeAt(0).getBoundingClientRect() : null;
      setFormatBar(rect && rect.width > 0 ? { rect, selection: editor.selection } : null);
    };
    showFormatBarRef.current = showFormatBar;
    let settle: ReturnType<typeof setTimeout> | undefined;
    let pointerSelecting = false;
    const onBarPointerDown = (event: PointerEvent) => {
      if ((event.target as HTMLElement).closest?.('[role="toolbar"]')) return;
      pointerSelecting = true;
    };
    const onBarPointerUp = () => {
      if (!pointerSelecting) return;
      pointerSelecting = false;
      // The selection is final on release (a double-click's word included): show the bar at once.
      clearTimeout(settle);
      showFormatBar();
    };
    /** After a selection change: the bar stays for the same selection, hides at once otherwise, and shows once the selection settles. */
    const updateFormatBar = () => {
      const shown = formatBarRef.current;
      const { selection } = editor;
      const same =
        shown?.selection.blockId === selection.blockId &&
        shown.selection.anchor === selection.anchor &&
        shown.selection.focus === selection.focus &&
        !editor.range &&
        !editor.blocks;
      if (same) return;
      if (shown) setFormatBar(null);
      clearTimeout(settle);
      if (!pointerSelecting && !isCollapsed(selection)) settle = setTimeout(showFormatBar, 300);
    };

    const onSelectionChange = () => {
      // While a drag selects across blocks, the editor's range stands for the browser's narrower selection.
      if (composing.current || dragRange) return;
      sync();
      refreshSlash();
      updateFormatBar();
    };

    const onBeforeInput = (event: InputEvent) => {
      // Nothing is typed in Vim's Normal and Visual modes; pasting still works.
      if (vimTakes(event.target) && event.inputType !== "insertFromPaste") {
        event.preventDefault();
        return;
      }
      setLinkCard(null);
      clearTimeout(settle);
      setFormatBar(null);
      if (composing.current || event.isComposing || event.inputType === "insertCompositionText") return;
      event.preventDefault();
      if (!sync()) return;
      if (editor.range && event.inputType.startsWith("delete")) {
        editor.removeSelection();
        edited();
        return;
      }
      // Marks apply within one block.
      if (editor.range && event.inputType.startsWith("format")) return;
      const data = event.data ?? event.dataTransfer?.getData("text/plain") ?? "";
      switch (event.inputType) {
        case "insertText":
        case "insertReplacementText":
        case "insertFromPaste": {
          if (!data) break;
          const before = editor.range ? null : editor.selection;
          const anchor = caretRect();
          // A pasted mention placeholder has no page to point at, so it's dropped.
          editor.type(data.replace(/\r\n?/g, "\n").replace(/\uFFFC/g, ""));
          if (before && (data === "/" || data === "@")) openMenuAt(before.blockId, Math.min(before.anchor, before.focus), anchor);
          break;
        }
        case "insertParagraph":
          editor.enter();
          break;
        case "insertLineBreak":
          editor.lineBreak();
          break;
        case "deleteContentBackward":
        case "deleteByCut":
          editor.deleteBackward();
          break;
        case "deleteWordBackward":
          editor.deleteBackward("word");
          break;
        case "deleteSoftLineBackward":
        case "deleteHardLineBackward":
          editor.setSelection({ ...editor.selection, anchor: 0 });
          editor.deleteBackward();
          break;
        case "deleteContentForward":
          editor.deleteForward();
          break;
        case "deleteWordForward":
          editor.deleteForward("word");
          break;
        case "formatBold":
          editor.toggleMark("bold");
          break;
        case "formatItalic":
          editor.toggleMark("italic");
          break;
        case "formatUnderline":
          editor.toggleMark("underline");
          break;
        case "historyUndo":
          editor.undo();
          break;
        case "historyRedo":
          editor.redo();
          break;
        default:
          return;
      }
      edited();
      refreshSlash();
    };

    const onCompositionStart = (event: CompositionEvent) => {
      // In Vim's Normal and Visual modes, refocusing cancels the composition before it inserts anything.
      if (vimTakes(event.target)) {
        const element = document.activeElement as HTMLElement | null;
        element?.blur();
        element?.focus({ preventScroll: true });
        placeSelection();
        return;
      }
      clearTimeout(settle);
      setFormatBar(null);
      // Text selected across blocks goes first (its own undo step); the composition then runs at the join.
      if (editor.range) {
        editor.removeSelection();
        writeSelection(root, editor.selection);
      }
      composing.current = true;
    };

    // While composing, the browser owns the text. At the end, read what changed and apply it as one edit.
    const onCompositionEnd = (event: CompositionEvent) => {
      if (!composing.current) return;
      composing.current = false;
      const element = (event.target as HTMLElement).closest<HTMLElement>("[data-block-id]");
      if (!element) return;
      const id = element.dataset.blockId!;
      const before = plain(getBlock(editor.state, id).content);
      const after = textOf(element).replace(/\n$/, before.endsWith("\n") ? "\n" : "");
      let start = 0;
      while (start < before.length && start < after.length && before[start] === after[start]) start++;
      let end = 0;
      while (end < before.length - start && end < after.length - start && before.at(-1 - end) === after.at(-1 - end)) end++;
      editor.setSelection({ blockId: id, anchor: start, focus: before.length - end });
      const inserted = after.slice(start, after.length - end);
      if (inserted) editor.type(inserted);
      else if (start !== before.length - end) editor.deleteBackward();
      renderRichText(element, getBlock(editor.state, id).content);
      edited();
      // Some keyboards (iPadOS with layered or dead keys) deliver `/` and `@` as composed text.
      if (inserted.endsWith("/") || inserted.endsWith("@")) openMenuAt(id, start + inserted.length - 1, null);
    };

    /** Moves the caret to another block without editing. */
    const moveTo = (selection: Selection) => {
      editor.setSelection(selection);
      writeSelection(root, selection);
    };

    const neighbour = (id: string, step: -1 | 1) => {
      const order = caretOrder(editor.state, editor.closed).filter((blockId) => editableOf(root, blockId));
      return order[order.indexOf(id) + step];
    };

    /** The block the arrow keys stop at before (-1) or after (1) `id`: a text block for the caret, or an image to select. */
    const arrowStop = (id: string, step: -1 | 1) => {
      const order = arrowOrder(editor.state, editor.closed).filter((blockId) =>
        getBlock(editor.state, blockId).type === "image" ? root.querySelector(`[data-block="${blockId}"]`) : editableOf(root, blockId),
      );
      return order[order.indexOf(id) + step];
    };

    /** Arrives at an arrow stop: selects an image whole, or puts the caret at `offset` in a text block. */
    const arriveAt = (id: string, offset: (element: HTMLElement) => number) => {
      if (getBlock(editor.state, id).type === "image") {
        editor.selectBlock(id);
        edited();
      } else moveTo(caret(id, offset(editableOf(root, id)!)));
    };

    /** Selects from `anchor` to `focus`: text within one block, or across blocks. */
    const selectBetween = (anchor: Point, focus: Point) => {
      if (anchor.blockId === focus.blockId) {
        moveTo({ blockId: anchor.blockId, anchor: anchor.offset, focus: focus.offset });
      } else {
        editor.setRange({ anchor, focus });
        writeRange(root, { anchor, focus });
      }
    };

    // ----- Vim mode -----

    /** Where the visual line holding a point starts and ends: a code block's text lines, wrapped as the browser lays them out. */
    const lineOf = ({ blockId, offset }: Point) => {
      const value = plain(getBlock(editor.state, blockId).content);
      const hardStart = value.lastIndexOf("\n", offset - 1) + 1;
      const found = value.indexOf("\n", offset);
      const hardEnd = found < 0 ? value.length : found;
      const element = editableOf(root, blockId);
      const at = Math.min(offset, hardEnd - 1);
      const line = element && hardEnd > hardStart ? charRect(element, at) : null;
      if (!element || !line) return { start: hardStart, end: hardEnd };
      // Characters drawn on the same line as the one at the cursor (those drawn nothing for go along).
      const sameLine = (index: number) => {
        const rect = charRect(element, index);
        const middle = rect && rect.top + rect.height / 2;
        return middle === null || (middle >= line.top - 1 && middle <= line.bottom + 1);
      };
      let start = at;
      while (start > hardStart && sameLine(start - 1)) start--;
      let end = at + 1;
      while (end < hardEnd && sameLine(end)) end++;
      return { start, end };
    };

    /** Lines in code are kept by character column; elsewhere ↓/↑'s horizontal position (`goalX`) is kept. */
    let codeColumn: number | null = null;
    const vimLayout: VimLayout = {
      line: lineOf,
      forgetColumn: () => {
        goalX.current = null;
        codeColumn = null;
      },
      vertical(from, step) {
        const up = step === -1;
        if (!("image" in from)) {
          const element = editableOf(root, from.blockId);
          if (!element) return null;
          goalX.current ??= rectAt(element, from.offset)?.left ?? element.getBoundingClientRect().left;
          const block = getBlock(editor.state, from.blockId);
          if (block.type === "code") {
            const value = plain(block.content);
            const here = lineOf(from);
            codeColumn ??= from.offset - here.start;
            const next = up ? (here.start > 0 ? lineOf({ blockId: block.id, offset: here.start - 1 }) : null) : here.end < value.length ? lineOf({ blockId: block.id, offset: here.end + 1 }) : null;
            if (next) return { blockId: block.id, offset: Math.min(next.start + codeColumn, next.end) };
          } else if (!offsetOnEdgeLine(element, from.offset, up ? "first" : "last")) {
            // A line up or down inside the block: the point half a line above or below.
            const rect = charRect(element, from.offset) ?? rectAt(element, from.offset);
            const to = rect && pointAt(root, goalX.current, up ? rect.top - rect.height / 2 : rect.bottom + rect.height / 2);
            if (to?.blockId === from.blockId) return to;
          }
        }
        const id = "image" in from ? from.image : from.blockId;
        // In a table, the column is kept, leaving the table from its first or last row.
        const target =
          getBlock(editor.state, id).type === "table_cell" ? verticalNeighbour(editor.state, id, up, editor.closed) : arrowStop(id, step);
        if (!target) return null;
        if (getBlock(editor.state, target).type === "image") return { image: target };
        const element = editableOf(root, target);
        if (!element) return null;
        if (goalX.current === null) return { blockId: target, offset: up ? plain(getBlock(editor.state, target).content).length : 0 };
        return { blockId: target, offset: offsetAtX(element, goalX.current, up ? "last" : "first") };
      },
    };
    const vim = new Vim(editor, vimLayout, {
      onMode: setVimMode,
      // The menu opens at the trigger once it's drawn.
      openMenu: (blockId, start) => requestAnimationFrame(() => openMenuAt(blockId, start, null, true)),
      copy: () => {
        placeSelection();
        document.execCommand("copy");
      },
      help: () => setVimHelp(true),
    });
    vimRef.current = vim;
    setVimMode(vim.mode);

    /** After a key Vim took: the DOM selection where the editor's is, now and once the edit is drawn. */
    const afterVim = () => {
      restoreSelection.current = true;
      placeSelection();
      refreshSlash();
    };

    /**
     * Shift+Arrow: at a block's edge, moves the selection's end into the next
     * text block; with text selected across blocks, moves it by a character or
     * line. Returns false where the browser extends the selection itself.
     */
    const extendSelection = (key: string): boolean => {
      const range = editor.range;
      const { selection } = editor;
      const anchor = range?.anchor ?? { blockId: selection.blockId, offset: selection.anchor };
      const focus = range?.focus ?? { blockId: selection.blockId, offset: selection.focus };
      const element = editableOf(root, focus.blockId);
      if (focus.blockId === editor.state.rootId || !element) return false;
      const value = plain(getBlock(editor.state, focus.blockId).content);
      const back = key === "ArrowUp" || key === "ArrowLeft";
      const vertical = key === "ArrowUp" || key === "ArrowDown";
      if (vertical) goalX.current ??= rectAt(element, focus.offset)?.left ?? element.getBoundingClientRect().left;
      else goalX.current = null;
      const atEdge = vertical ? offsetOnEdgeLine(element, focus.offset, back ? "first" : "last") : focus.offset === (back ? 0 : value.length);
      if (atEdge) {
        const target = neighbour(focus.blockId, back ? -1 : 1);
        // The title never takes part; at the page's edges the selection stays.
        if (!target || target === editor.state.rootId) return range !== null;
        const targetElement = editableOf(root, target)!;
        const offset = vertical
          ? offsetAtX(targetElement, goalX.current!, back ? "last" : "first")
          : back
            ? plain(getBlock(editor.state, target).content).length
            : 0;
        selectBetween(anchor, { blockId: target, offset });
        return true;
      }
      if (!range) return false;
      if (!vertical) {
        const offset = back ? previousCharacter(value, focus.offset) : nextCharacter(value, focus.offset);
        selectBetween(anchor, { blockId: focus.blockId, offset });
        return true;
      }
      // A line up or down inside the block: the point half a line above or below.
      const rect = rectAt(element, focus.offset);
      const to = rect && pointAt(root, goalX.current!, back ? rect.top - rect.height / 2 : rect.bottom + rect.height / 2);
      if (to?.blockId === focus.blockId) selectBetween(anchor, to);
      return true;
    };

    /** The two ends of a range in reading order. */
    const ordered = (range: TextRange): [Point, Point] => {
      const order = documentOrder(editor.state);
      const before = order.indexOf(range.anchor.blockId) < order.indexOf(range.focus.blockId);
      return before ? [range.anchor, range.focus] : [range.focus, range.anchor];
    };

    /** Keys over text selected across blocks, besides typing and Enter. Returns whether the key was handled. */
    const onRangeKey = (event: KeyboardEvent, range: TextRange): boolean => {
      const mod = event.metaKey || event.ctrlKey;
      if (event.key === "Escape") {
        editor.rangeToBlocks();
        edited();
        return true;
      }
      if (event.key === "Backspace" || event.key === "Delete") {
        editor.removeSelection();
        edited();
        return true;
      }
      // Typing replaces the range here: Firefox sends no input events while the selection spans blocks.
      if (event.key.length === 1 && !mod && !event.altKey) {
        editor.type(event.key);
        edited();
        return true;
      }
      if (event.key.startsWith("Arrow") && !event.shiftKey && !mod && !event.altKey) {
        const [start, end] = ordered(range);
        const point = event.key === "ArrowLeft" || event.key === "ArrowUp" ? start : end;
        moveTo(caret(point.blockId, point.offset));
        return true;
      }
      // Nesting and marks apply within one block.
      return event.key === "Tab" || (mod && ["b", "i", "u", "e", "k"].includes(event.key.toLowerCase()));
    };

    /** Cmd/Ctrl+Shift+0–8: turns the caret's block, the blocks a range touches, or the selected blocks into a type. */
    const turnIntoKey = (event: KeyboardEvent): boolean => {
      const value = TURN_INTO_KEYS[event.code];
      const type = value && TURN_INTO.find((t) => t.value === value);
      if (!type || !(event.metaKey || event.ctrlKey) || !event.shiftKey || event.altKey) return false;
      event.preventDefault();
      editor.turnInto(type.action);
      edited();
      return true;
    };

    /** Keys while whole blocks are selected (focus is on the editor itself). */
    const onBlocksKey = (event: KeyboardEvent) => {
      if (turnIntoKey(event)) return;
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      const vertical = event.key === "ArrowUp" || event.key === "ArrowDown";
      const step = event.key === "ArrowUp" ? -1 : 1;
      const back = event.key === "ArrowUp" || event.key === "ArrowLeft";
      const blocks = editor.blocks!;
      // A lone selected image is an arrow stop like the caret: the arrows go on to the next stop.
      const loneImage = blocks.anchor === blocks.focus && getBlock(editor.state, blocks.focus).type === "image";
      const target = loneImage && event.key.startsWith("Arrow") && !event.shiftKey && !mod && !event.altKey && arrowStop(blocks.focus, back ? -1 : 1);
      if (target) {
        event.preventDefault();
        arriveAt(target, () => (back ? plain(getBlock(editor.state, target).content).length : 0));
        return;
      }
      if (event.key === "Escape") editor.selectBlocks(null);
      else if (vertical && mod && event.shiftKey) editor.moveBlocks(step);
      else if (vertical && !mod && !event.altKey) editor.stepBlocks(step, event.shiftKey);
      else if (event.key === "Backspace" || event.key === "Delete") editor.deleteBlocks();
      else if (event.key === "Tab") editor.tab(event.shiftKey);
      else if (event.key === "Enter" && !mod) editor.editBlocks();
      else if (mod && key === "d") editor.duplicateBlocks();
      else if (mod && key === "a") editor.selectAll();
      else if (mod && key === "z") void (event.shiftKey ? editor.redo() : editor.undo());
      else if (mod && key === "y") editor.redo();
      // Copy, cut and paste arrive as clipboard events; other keys with modifiers belong to the browser.
      else if (mod || event.altKey) return;
      // Typing does nothing while blocks are selected.
      else if (event.key.length !== 1) return;
      event.preventDefault();
      edited();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (composing.current || event.isComposing) return;
      if (editor.blocks && event.target === root) {
        const blocks = editor.blocks;
        const vimOnBlocks = vimOnRef.current ? vimRef.current : null;
        // In Vim mode `j` and `k` go on from a selected image like ↓ and ↑.
        const loneImage = blocks.anchor === blocks.focus && getBlock(editor.state, blocks.focus).type === "image";
        const plainKey = !event.metaKey && !event.ctrlKey && !event.altKey;
        if (vimOnBlocks && loneImage && plainKey && (event.key === "j" || event.key === "k")) {
          event.preventDefault();
          vimOnBlocks.fromImage(blocks.focus, event.key === "j" ? 1 : -1);
          afterVim();
          return;
        }
        onBlocksKey(event);
        // Esc ends the block selection back in Normal mode.
        if (vimOnBlocks && event.key === "Escape") vimOnBlocks.toNormal();
        return;
      }
      // Only keys typed into the text: buttons placed inside the editor (a task's actions) keep their own keys.
      if (!(event.target instanceof HTMLElement) || !event.target.closest(".editable")) return;
      const selection = sync();
      if (!selection) return;
      const element = editableOf(root, selection.blockId)!;
      const length = plain(getBlock(editor.state, selection.blockId).content).length;
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

      // While the slash menu is open, it gets the navigation keys.
      const menu = slashRef.current;
      const matches = menu && slashMatches(editor, menu, foundRef.current);
      if (menu && matches && !mod) {
        const index = matches.commands.findIndex((c) => c.value === menu.active);
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          const count = matches.commands.length;
          if (count > 0) {
            const next = (index + (event.key === "ArrowDown" ? 1 : -1) + count) % count;
            setSlash({ ...menu, active: matches.commands[next]!.value });
          }
          return;
        }
        // Tab and Page Down turn to the next page, Shift+Tab and Page Up back. Tab never nests the block while the menu is open.
        if (event.key === "Tab" || event.key === "PageDown" || event.key === "PageUp") {
          event.preventDefault();
          setSlash(
            turnPage(editor, menu, event.key === "PageUp" || (event.key === "Tab" && event.shiftKey) ? -1 : 1, foundRef.current),
          );
          return;
        }
        if (event.key === "Enter" && index >= 0) {
          event.preventDefault();
          applySlash(matches.commands[index]!);
          return;
        }
        if (event.key === "Escape") {
          event.preventDefault();
          setSlash(null);
          return;
        }
      }
      // Vim mode gets the keys first: every key without Ctrl, Cmd or Alt in Normal and Visual (and Ctrl+R), Esc in Insert.
      const vimHere = vimOnRef.current && selection.blockId !== editor.state.rootId ? vimRef.current : null;
      if (vimHere?.mode === "insert" && event.key === "Escape" && !mod && !linkCardRef.current && !formatBarRef.current) {
        event.preventDefault();
        vimHere.key("Escape");
        afterVim();
        return;
      }
      const ctrlR = event.ctrlKey && !event.metaKey && !event.altKey && key === "r";
      if (vimHere && vimHere.mode !== "insert" && (!(mod || event.altKey) || ctrlR)) {
        event.preventDefault();
        setLinkCard(null);
        clearTimeout(settle);
        setFormatBar(null);
        vimHere.key(event.key, ctrlR);
        afterVim();
        return;
      }
      if (event.shiftKey && !mod && !event.altKey && event.key.startsWith("Arrow") && extendSelection(event.key)) {
        event.preventDefault();
        return;
      }
      if (turnIntoKey(event)) {
        refreshSlash();
        return;
      }
      if (editor.range && onRangeKey(event, editor.range)) {
        event.preventDefault();
        return;
      }
      let handled = true;

      if (event.key === "Enter" && mod && draftRef.current) {
        event.preventDefault();
        draftRef.current.onSubmit();
        return;
      }
      if (event.key === "Enter" && mod && ["code", "table_cell"].includes(getBlock(editor.state, selection.blockId).type)) {
        editor.exitBlock();
      } else if (event.key === "Enter" && !mod) {
        if (event.shiftKey) editor.lineBreak();
        else editor.enter();
      } else if (event.key === "Backspace" && isCollapsed(selection) && selection.focus === 0 && !mod && !event.altKey) {
        editor.deleteBackward();
      } else if (event.key === "Delete" && isCollapsed(selection) && selection.focus === length && !mod && !event.altKey) {
        editor.deleteForward();
      } else if (event.key === "Tab") {
        editor.tab(event.shiftKey);
      } else if (event.key === "Escape" && selection.blockId !== editor.state.rootId) {
        // A link card open over the text closes first.
        if (linkCardRef.current) setLinkCard(null);
        else if (formatBarRef.current) setFormatBar(null);
        // With Vim mode on, Esc is Vim's (Space then Esc selects the block).
        else if (!vimHere) editor.selectBlock(selection.blockId);
      } else if (mod && key === "a" && selection.blockId !== editor.state.rootId) {
        // The block's text first; once it's all selected, every block of the page.
        const whole = Math.min(selection.anchor, selection.focus) === 0 && Math.max(selection.anchor, selection.focus) === length;
        if (editor.range || whole) editor.selectAll();
        else {
          // A caret move alone redraws nothing, so the page's selection is set here.
          editor.setSelection({ blockId: selection.blockId, anchor: 0, focus: length });
          writeSelection(root, editor.selection);
        }
      } else if (mod && key === "z") {
        if (event.shiftKey) editor.redo();
        else editor.undo();
      } else if (mod && key === "y") {
        editor.redo();
      } else if (mod && key === "b") {
        editor.toggleMark("bold");
      } else if (mod && key === "i") {
        editor.toggleMark("italic");
      } else if (mod && key === "u") {
        editor.toggleMark("underline");
      } else if (mod && event.shiftKey && key === "s") {
        editor.toggleMark("strikethrough");
      } else if (mod && key === "e") {
        editor.toggleMark("code");
      } else if (mod && key === "k" && getBlock(editor.state, selection.blockId).type === "code") {
        // Code holds no links.
      } else if (mod && key === "k") {
        const content = getBlock(editor.state, selection.blockId).content;
        if (!isCollapsed(selection)) {
          const start = Math.min(selection.anchor, selection.focus);
          const end = Math.max(selection.anchor, selection.focus);
          setLinkFor({ selection, href: linkAt(content, start, end) ?? "" });
        } else {
          // With the caret on a link, edit that whole link.
          const link = linkRangeAt(content, selection.focus);
          if (link) {
            const whole = { blockId: selection.blockId, anchor: link.start, focus: link.end };
            editor.setSelection(whole);
            writeSelection(root, whole);
            setLinkFor({ selection: whole, href: link.href });
          }
        }
      } else {
        handled = false;
        // Arrows leave the block only from its edges; inside it the browser moves the caret.
        const plainArrow = !mod && !event.shiftKey && !event.altKey;
        if (plainArrow && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
          const up = event.key === "ArrowUp";
          if (caretOnEdgeLine(element, up ? "first" : "last")) {
            // In a table, ↑ and ↓ keep to the column, leaving the table from its first or last row.
            const inTable = getBlock(editor.state, selection.blockId).type === "table_cell";
            const target = inTable
              ? verticalNeighbour(editor.state, selection.blockId, up, editor.closed)
              : arrowStop(selection.blockId, up ? -1 : 1);
            if (target) {
              goalX.current ??= caretRect()?.left ?? element.getBoundingClientRect().left;
              const x = goalX.current;
              arriveAt(target, (at) => offsetAtX(at, x, up ? "last" : "first"));
              event.preventDefault();
            } else if (!up && editor.exitBlock()) {
              // Nothing below a table or code block: ↓ leaves it for a new paragraph.
              event.preventDefault();
              edited();
            }
          }
          return;
        }
        if (plainArrow && event.key === "ArrowLeft" && isCollapsed(selection) && selection.focus === 0) {
          const target = arrowStop(selection.blockId, -1);
          if (target) {
            arriveAt(target, () => plain(getBlock(editor.state, target).content).length);
            event.preventDefault();
          }
        } else if (plainArrow && event.key === "ArrowRight" && isCollapsed(selection) && selection.focus === length) {
          const target = arrowStop(selection.blockId, 1);
          if (target) {
            arriveAt(target, () => 0);
            event.preventDefault();
          } else if (editor.exitBlock()) {
            event.preventDefault();
            edited();
          }
        }
        if (!event.key.startsWith("Arrow")) goalX.current = null;
        return;
      }
      if (handled) {
        event.preventDefault();
        edited();
        refreshSlash();
      }
    };

    applySlashRef.current = applySlash;
    openMenuRef.current = openMenuAt;

    // Browsers don't follow links inside editable text: links to app pages open here, others in a new tab.
    const onClick = (event: MouseEvent) => {
      const link = (event.target as HTMLElement).closest<HTMLAnchorElement>(".editable a[href]");
      if (!link || !root.contains(link)) return;
      event.preventDefault();
      if (link.origin === window.location.origin) void navigateRef.current(withoutBase(link.pathname) + link.search + link.hash);
      else window.open(link.href, "_blank", "noopener,noreferrer");
    };

    // Resting on a link shows its card (after a moment); leaving the link starts closing it, unless the pointer reaches the card.
    // Pointer events, not mouse events: they arrive in order with the card's pointerenter, which cancels the close.
    const onPointerOver = (event: PointerEvent) => {
      const link = (event.target as HTMLElement).closest<HTMLAnchorElement>(".editable a[href]");
      if (!link || !root.contains(link)) return;
      cardTimers.cancelClose();
      if (linkCardRef.current?.element === link) return;
      cardTimers.open(() => showLinkCard(link));
    };
    const onPointerOut = (event: PointerEvent) => {
      const link = (event.target as HTMLElement).closest<HTMLAnchorElement>(".editable a[href]");
      if (!link || link.contains(event.relatedTarget as Node | null)) return;
      cardTimers.cancelOpen();
      if (linkCardRef.current) cardTimers.close(() => setLinkCard(null));
    };
    const onScroll = () => {
      setLinkCard(null);
      // The bar follows the selection.
      if (formatBarRef.current) showFormatBar();
    };

    // ----- Clipboard -----

    /** Pasted Markdown's mentions and page links resolve when they name a page by its full ID (our own copies). */
    const pasteWriter: MarkdownWriter = {
      findTarget: (kind, id) => (kind === "page" && id.length >= 32 ? { pageId: id, href: `/pages/${id}`, title: mentionTargetsRef.current[id]?.title ?? "Untitled" } : null),
      newId: () => crypto.randomUUID(),
    };
    /** Copies for this app: mentions and links by full ID, so pasting back rebuilds them exactly. */
    const appReader: MarkdownReader = {
      mentionTarget: (pageId) => ({ kind: "page", id: pageId, title: mentionTargetsRef.current[pageId]?.title ?? "Untitled" }),
      referenceTarget: (targetId) => {
        const target = page.references[targetId];
        if (target?.status === "page") return { kind: "page", id: target.pageId, title: plain(target.title) || "Untitled" };
        return null;
      },
      appLink: () => undefined,
      pageId: (id) => id,
      contentUrl: (id) => contentUrlsRef.current[id] ?? withBase(`/content/${id}`),
    };
    /** Copies for other apps: mentions as `@Title`, app links as full URLs. */
    const plainReader: MarkdownReader = {
      ...appReader,
      appLink: (href) => (href.startsWith("/") ? `${window.location.origin}${withBase(href)}` : undefined),
      contentUrl: (id) => new URL(appReader.contentUrl(id), window.location.origin).href,
    };
    const readable = (markdown: string) => markdown.replace(/@\[([^\]]*)\]\((?:page|task):[^)\s]+\)/g, "@$1");

    /** Pastes the clipboard as blocks: our own copies first, then HTML, then plain text read as Markdown. */
    const onPaste = (event: ClipboardEvent) => {
      const data = event.clipboardData;
      if (!data || composing.current || (!editor.blocks && !sync())) return;
      // Pasted images (a screenshot, a copied image) are uploaded; the text and HTML beside them only name them.
      const images = imageFiles(data.files);
      if (images.length > 0) {
        event.preventDefault();
        void addImagesRef.current(images, editor.blocks ? editor.selectedRoots().at(-1)! : editor.selection.blockId);
        return;
      }
      let markdown = data.getData(APP_FORMAT);
      const html = markdown ? "" : data.getData("text/html");
      if (html) markdown = htmlToMarkdown(new DOMParser().parseFromString(html, "text/html").body);
      if (!markdown.trim()) markdown = data.getData("text/plain");
      const blocks = fromMarkdown(markdown.replace(/\r\n?/g, "\n"), pasteWriter);
      // Code, table cells and the title take plain text, typed by `beforeinput` as before.
      if (blocks.length > 0 && editor.paste(blocks)) {
        event.preventDefault();
        edited();
      }
    };

    // ----- Dropping images -----

    /** Images in the page are moved by their handle, not dragged into the text. */
    const onDragStart = (event: DragEvent) => {
      if ((event.target as Element | null)?.closest?.(".block-image")) event.preventDefault();
    };
    const carriesFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;
    /** Files are never dropped into the text; image files are taken. */
    const onDragOver = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      const images = Array.from(event.dataTransfer!.items).some((item) => item.kind === "file" && item.type.startsWith("image/"));
      event.dataTransfer!.dropEffect = images ? "copy" : "none";
    };
    /** The block a drop at height `y` goes after: the last one starting above it, or the title (first on the page). */
    const dropTarget = (y: number) => {
      let at = editor.state.rootId;
      for (const element of root.querySelectorAll<HTMLElement>(".editor-body [data-block]")) {
        if (element.getBoundingClientRect().top > y) break;
        if (editor.state.blocks[element.dataset.block!]) at = element.dataset.block!;
      }
      return at;
    };
    const onDrop = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      const images = imageFiles(event.dataTransfer!.files);
      if (images.length > 0) void addImagesRef.current(images, dropTarget(event.clientY));
    };

    /** Where a DOM position is in the editor's text, or `null` outside an editable block. */
    const domPoint = (node: Node | null, offset: number) => {
      const element = (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>(".editable[data-block-id]");
      if (!element || !root.contains(element) || element.dataset.blockId === editor.state.rootId) return null;
      return { blockId: element.dataset.blockId!, offset: offsetOf(element, node!, offset) };
    };

    /**
     * Puts the selection on the clipboard: selected blocks, or text across
     * blocks, as Markdown and in the app format; text within one block as the
     * browser's text plus the app format, so marks survive a paste back.
     * Returns whether anything was written.
     */
    const writeClipboard = (data: DataTransfer): boolean => {
      let trees = editor.blocks ? blockTrees(editor.state, editor.selectedRoots()) : null;
      if (!trees && editor.range) trees = selectedTrees(editor.state, editor.range.anchor, editor.range.focus);
      if (trees) {
        data.setData("text/plain", readable(toMarkdown(trees, plainReader)));
        data.setData(APP_FORMAT, toMarkdown(trees, appReader));
        return true;
      }
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return false;
      const from = domPoint(selection.anchorNode, selection.anchorOffset);
      const to = domPoint(selection.focusNode, selection.focusOffset);
      if (!from || !to) return false;
      if (from.blockId === to.blockId) {
        const content = getBlock(editor.state, from.blockId).content;
        const span = slice(content, Math.min(from.offset, to.offset), Math.max(from.offset, to.offset));
        const node = { block: { id: from.blockId, type: "paragraph", props: {}, content: span } as never, children: [] };
        data.setData("text/plain", selection.toString());
        data.setData(APP_FORMAT, toMarkdown([node], appReader));
      } else {
        const trees = selectedTrees(editor.state, from, to);
        data.setData("text/plain", readable(toMarkdown(trees, plainReader)));
        data.setData(APP_FORMAT, toMarkdown(trees, appReader));
      }
      return true;
    };

    const onCopy = (event: ClipboardEvent) => {
      if (event.clipboardData && writeClipboard(event.clipboardData)) event.preventDefault();
    };

    /** Cuts like copying, then removes what was selected as one undo step. */
    const onCut = (event: ClipboardEvent) => {
      if (composing.current || !event.clipboardData) return;
      if (!editor.blocks) sync();
      if (!writeClipboard(event.clipboardData)) return;
      event.preventDefault();
      if (editor.blocks || editor.range) editor.removeSelection();
      else editor.deleteBackward();
      edited();
    };

    // ----- Selecting across blocks with the pointer -----

    // Browsers keep a drag-selection inside the block it starts in: past it, the editor selects across blocks itself.
    // It does so on mousemove, which follows pointermove, so that cancelling it also stops the browser's own
    // selecting (Firefox narrows the selection back to one block on its mousemove otherwise).
    let dragFrom: Point | null = null;
    /** The range across blocks a drag has selected so far; the browser's own (narrower) selection is ignored meanwhile. */
    let dragRange: TextRange | null = null;
    const onPointerDown = (event: PointerEvent) => {
      dragFrom = null;
      dragRange = null;
      // A click while in Visual mode returns to Normal; otherwise clicking keeps the mode.
      if (vimOnRef.current && vimRef.current?.mode === "visual") vimRef.current.toNormal();
      if (event.button !== 0 || event.pointerType === "touch" || event.shiftKey) return;
      if (!(event.target as HTMLElement).closest?.(".editable")) return;
      const from = pointAt(root, event.clientX, event.clientY);
      if (from && from.blockId !== editor.state.rootId) dragFrom = from;
    };
    const onMouseMove = (event: MouseEvent) => {
      if (!dragFrom || (event.buttons & 1) === 0) return;
      // Near the window's top or bottom, the page scrolls on.
      if (event.clientY < 40) window.scrollBy(0, -16);
      else if (event.clientY > window.innerHeight - 40) window.scrollBy(0, 16);
      const to = pointAt(root, event.clientX, event.clientY);
      if (!to || to.blockId === editor.state.rootId) return;
      if (to.blockId === dragFrom.blockId && !dragRange) return;
      event.preventDefault();
      dragRange = to.blockId === dragFrom.blockId ? null : { anchor: dragFrom, focus: to };
      selectBetween(dragFrom, to);
    };
    const onMouseUp = (event: MouseEvent) => {
      const range = dragRange;
      dragFrom = null;
      dragRange = null;
      if (!range) return;
      // Releasing the button may narrow the selection to one block again (Firefox); the range stands.
      event.preventDefault();
      editor.setRange(range);
      writeRange(root, range);
      requestAnimationFrame(() => {
        if (editor.range !== range) return;
        writeRange(root, range);
      });
    };
    /** A click outside the editor ends a block selection; menus opened from the editor keep it. */
    const onDocumentPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement;
      if (editor.blocks && !root.contains(target) && !target.closest?.('[role="menu"], [role="presentation"]')) {
        editor.selectBlocks(null);
      }
    };

    /** Clicks select non-text blocks; links and controls keep their own behavior. */
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const blockElement = target.closest?.<HTMLElement>("[data-block]");
      const id = blockElement && root.contains(blockElement) ? blockElement.dataset.block : undefined;
      const nonText = id && ["image", "divider", "page", "reference"].includes(editor.state.blocks[id]?.type ?? "");
      if (event.button === 0 && id && nonText && !target.closest("a, button, input, select, textarea, [role=button]") && selectableOrder(editor.state, editor.closed).includes(id)) {
        event.preventDefault();
        if (event.shiftKey) editor.extendBlocks(id);
        else editor.selectBlock(id);
        edited();
        return;
      }
      if (!event.shiftKey || event.button !== 0 || !(event.target as HTMLElement).closest?.(".editable")) return;
      const { selection } = editor;
      const anchor = editor.range?.anchor ?? { blockId: selection.blockId, offset: selection.anchor };
      const to = pointAt(root, event.clientX, event.clientY);
      if (!to || to.blockId === editor.state.rootId || anchor.blockId === editor.state.rootId) return;
      if (to.blockId === anchor.blockId && !editor.range) return;
      event.preventDefault();
      selectBetween(anchor, to);
    };

    document.addEventListener("selectionchange", onSelectionChange);
    root.addEventListener("dragstart", onDragStart);
    root.addEventListener("dragover", onDragOver);
    root.addEventListener("drop", onDrop);
    root.addEventListener("click", onClick);
    root.addEventListener("pointerover", onPointerOver);
    root.addEventListener("pointerout", onPointerOut);
    window.addEventListener("scroll", onScroll, true);
    root.addEventListener("beforeinput", onBeforeInput);
    root.addEventListener("paste", onPaste);
    root.addEventListener("copy", onCopy);
    root.addEventListener("cut", onCut);
    root.addEventListener("pointerdown", onPointerDown);
    root.addEventListener("mousedown", onMouseDown);
    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("pointerdown", onDocumentPointerDown);
    document.addEventListener("mouseup", onMouseUp);
    root.addEventListener("pointerdown", onBarPointerDown);
    document.addEventListener("pointerup", onBarPointerUp);
    root.addEventListener("keydown", onKeyDown);
    root.addEventListener("compositionstart", onCompositionStart);
    root.addEventListener("compositionend", onCompositionEnd);
    return () => {
      document.removeEventListener("selectionchange", onSelectionChange);
      root.removeEventListener("dragstart", onDragStart);
      root.removeEventListener("dragover", onDragOver);
      root.removeEventListener("drop", onDrop);
      root.removeEventListener("click", onClick);
      root.removeEventListener("pointerover", onPointerOver);
      root.removeEventListener("pointerout", onPointerOut);
      window.removeEventListener("scroll", onScroll, true);
      cardTimers.cancelOpen();
      cardTimers.cancelClose();
      root.removeEventListener("beforeinput", onBeforeInput);
      root.removeEventListener("paste", onPaste);
      root.removeEventListener("copy", onCopy);
      root.removeEventListener("cut", onCut);
      root.removeEventListener("pointerdown", onPointerDown);
      root.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("pointerdown", onDocumentPointerDown);
      document.removeEventListener("mouseup", onMouseUp);
      root.removeEventListener("pointerdown", onBarPointerDown);
      document.removeEventListener("pointerup", onBarPointerUp);
      clearTimeout(settle);
      root.removeEventListener("keydown", onKeyDown);
      root.removeEventListener("compositionstart", onCompositionStart);
      root.removeEventListener("compositionend", onCompositionEnd);
    };
  }, [editor, setSlash, setFormatBar]);

  // Screen readers follow the highlighted command while focus stays in the block.
  useEffect(() => {
    if (!slash || !rootRef.current) return;
    const element = editableOf(rootRef.current, slash.blockId);
    if (!element) return;
    element.setAttribute("aria-controls", SLASH_MENU_ID);
    if (slash.active)
      element.setAttribute("aria-activedescendant", `${SLASH_MENU_ID}-option-${encodeURIComponent(slash.active)}`);
    return () => {
      element.removeAttribute("aria-controls");
      element.removeAttribute("aria-activedescendant");
    };
  }, [slash]);

  const slashOptions = slash ? (slashMatches(editor, slash, found)?.commands ?? []) : [];

  // ----- Link card actions -----

  const openLink = (card: LinkCard) => {
    setLinkCard(null);
    const link = card.element;
    if (link.origin === window.location.origin) void navigate(withoutBase(link.pathname) + link.search + link.hash);
    else window.open(link.href, "_blank", "noopener,noreferrer");
  };
  const editLink = (card: LinkCard) => {
    setLinkCard(null);
    const whole = { blockId: card.blockId, anchor: card.start, focus: card.end };
    editor.setSelection(whole);
    if (rootRef.current) writeSelection(rootRef.current, whole);
    setLinkFor({ selection: whole, href: card.href });
  };
  const removeLink = (card: LinkCard) => {
    setLinkCard(null);
    editor.setSelection({ blockId: card.blockId, anchor: card.start, focus: card.end });
    editor.setLink(null);
    editor.setSelection(caret(card.blockId, card.end));
    restoreSelection.current = true;
  };
  const editMentionLabel = (card: LinkCard) => {
    setLinkCard(null);
    const at = caret(card.blockId, card.start);
    editor.setSelection(at);
    if (rootRef.current) writeSelection(rootRef.current, at);
    setLabelFor({ selection: at, label: card.element.dataset.title ?? "" });
  };

  const actions = useMemo(
    () => ({
      toggleTodo: (id: string) => editor.toggleTodo(id),
      toggleOpen: (id: string) => editor.toggleOpen(id),
      run: (command: (editor: Editor) => unknown, restore = true) => {
        const revision = editor.revision;
        command(editor);
        // The caret goes back only when something changed: otherwise a later render would move it (and scroll) unasked.
        if (restore && editor.revision !== revision) restoreSelection.current = true;
      },
      peek: <T,>(read: (editor: Editor) => T): T => read(editor),
    }),
    [editor],
  );

  /** What blocks' handles do: select, open the menu's commands, and drag. */
  const handleActions = useMemo((): HandleActions => {
    const run = (command: () => unknown) => () => {
      command();
      restoreSelection.current = true;
    };
    /** Adds a `/` block beside a block, then opens the slash menu on it once the caret is there. */
    const add = (id: string, side: "before" | "after") => {
      editor.addBlock(id, side);
      restoreSelection.current = true;
      requestAnimationFrame(() => openMenuRef.current?.(editor.selection.blockId, 0, null));
    };
    /** "Turn into" and its list of types, the type every changeable selected block shares checked. */
    const turnIntoItem = (): HandleMenuItem => {
      const targets = editor.turnIntoTargets().filter((id) => canTurnInto(editor.state, id));
      const shared = (change: TypeChange) =>
        targets.length > 0 &&
        targets.every((id) => {
          const block = getBlock(editor.state, id);
          return block.type === change.type && (change.type !== "heading" || block.props.level === change.props.level);
        });
      return {
        value: "turn-into",
        label: "Turn into",
        disabled: targets.length === 0,
        onClick: () => {},
        items: TURN_INTO.map(({ value, label, action }) => ({
          value,
          label: `${shared(action) ? "✓ " : ""}${label}`,
          onClick: run(() => editor.turnInto(action)),
        })),
      };
    };
    return {
      select: (id, extend) => {
        if (extend) editor.extendBlocks(id);
        else if (!editor.isSelected(id)) editor.selectBlock(id);
        restoreSelection.current = true;
      },
      menu: (id) => [
        ...(editor.state.blocks[id]?.type === "image" && editor.selectedRoots().length <= 1
          ? [
              {
                value: "alt",
                label: "Alt text…",
                onClick: () => setAltFor({ id, alt: String(getBlock(editor.state, id).props.alt ?? "") }),
              },
            ]
          : []),
        turnIntoItem(),
        { value: "add-below", label: "Add below", onClick: () => add(id, "after") },
        { value: "delete", label: "Delete", disabled: !editor.canActOnBlocks("delete"), onClick: run(() => editor.deleteBlocks()) },
        { value: "duplicate", label: "Duplicate", disabled: !editor.canActOnBlocks("duplicate"), onClick: run(() => editor.duplicateBlocks()) },
        { value: "up", label: "Move up", disabled: !editor.canActOnBlocks(-1), onClick: run(() => editor.moveBlocks(-1)) },
        { value: "down", label: "Move down", disabled: !editor.canActOnBlocks(1), onClick: run(() => editor.moveBlocks(1)) },
        {
          value: "copy",
          label: "Copy",
          // Copying from the editor writes both clipboard formats, as Cmd/Ctrl+C does.
          onClick: () => {
            rootRef.current?.focus({ preventScroll: true });
            document.execCommand("copy");
          },
        },
      ],
      startDrag: (id, event, onStart) => {
        if (!rootRef.current) return;
        dragBlocks({ root: rootRef.current, editor, id, event, onStart, onEnd: () => (restoreSelection.current = true) });
      },
      add,
      zoom: (id, image) => {
        if (!editor.isSelected(id)) editor.selectBlock(id);
        setZoomed(image);
      },
      refocus: placeSelection,
    };
  }, [editor, placeSelection]);

  // ----- The formatting bar's commands -----

  const bar = formatBar && !editor.range && !editor.blocks ? formatBarFor(editor.state, editor.selection) : null;
  /** The selected text's block type, as Turn into names it. */
  const barBlock = bar ? editor.state.blocks[editor.selection.blockId] : undefined;
  const isType = (action: TypeChange) =>
    barBlock?.type === action.type && (action.type !== "heading" || barBlock.props.level === action.props.level);
  const barTypeLabel = TURN_INTO.find((t) => isType(t.action))?.label ?? "Text";
  /** Runs a bar command, then puts the selection back and the bar over it. */
  const fromBar = (command: () => unknown) => {
    command();
    restoreSelection.current = true;
    requestAnimationFrame(() => {
      placeSelection();
      showFormatBarRef.current();
    });
  };
  const barTypes = (): BarType[] =>
    TURN_INTO.map(({ value, label, action }) => ({
      value,
      label,
      current: isType(action),
      choose: () => fromBar(() => editor.turnInto(action)),
    }));
  const barLink = () => {
    const { selection } = editor;
    const content = getBlock(editor.state, selection.blockId).content;
    setFormatBar(null);
    setLinkFor({ selection, href: linkAt(content, Math.min(selection.anchor, selection.focus), Math.max(selection.anchor, selection.focus)) ?? "" });
  };

  const { state, closed } = editor;
  const headings = outline ? headingsOf(state, closed) : [];
  const sectionCounts = countBySection(state, headings);
  // A new value only when the suggestions change, so blocks re-render only then.
  const badgeKey = suggestions.views.map(({ id }) => (state.blocks[id] ? `${id}:${suggestionAnchor(state, id)}` : "")).join(" ");
  const badges = useMemo(() => {
    const byBlock = new Map<string, BadgeView[]>();
    for (const { id, author, action } of suggestions.views) {
      if (!editor.state.blocks[id]) continue;
      const anchor = suggestionAnchor(editor.state, id);
      byBlock.set(anchor, [...(byBlock.get(anchor) ?? []), { id, author, label: SUGGESTION_LABELS[action] }]);
    }
    return { byBlock, goTo: goToSuggestion };
  }, [badgeKey, suggestions.views, goToSuggestion]);
  const selectedRoots = editor.selectedRoots();
  // A new value only when the selection changes, so blocks re-render only then.
  const selectedKey = selectedRoots.join(" ");
  const blockSelection = useMemo(
    () => ({ selected: new Set(selectedKey ? selectedKey.split(" ") : []), handles: draft || page.surface === "comment" ? null : handleActions }),
    [selectedKey, draft === undefined, page.surface, handleActions],
  );
  // Uploads and failures are said in words; otherwise an icon, green once everything is saved.
  const saveIcon = uploading === 0 && (status === "saved" || status === "pending" || status === "saving");
  const statusText = saveIcon ? (
    <span
      role="status"
      aria-label={STATUS_TEXT[status]}
      title={STATUS_TEXT[status]}
      className="save-status"
    >
      <Icon name="save" color={status === "saved" ? "success" : "inherit"} />
    </span>
  ) : (
    <span aria-live="polite">
      <Typography variant="caption" color={status === "failed" || status === "retrying" ? "error" : "text.secondary"}>
        {uploading > 0 ? (uploading === 1 ? "Uploading image…" : `Uploading ${uploading} images…`) : STATUS_TEXT[status]}
      </Typography>
    </span>
  );
  const root = state.blocks[state.rootId]!;

  return (
    <MentionTargetsContext.Provider value={mentionTargets}>
      <SuggestionsContext.Provider value={{ ...suggestions, busy: deciding }}>
        <SuggestionBadgesContext.Provider value={badges}>
        <BlockSelectionContext.Provider value={blockSelection}>
        <ImageSourceContext.Provider value={imageSource}>
        <div
          className={vimOn ? `page-editor vim-${vimMode}` : "page-editor"}
          ref={rootRef}
          tabIndex={-1}
          role="group"
          aria-label="Page content"
          style={{ "--editor-link": linkColor } as CSSProperties}
        >
          <span className="visually-hidden" aria-live="polite">
            {selectedRoots.length === 0 ? "" : selectedRoots.length === 1 ? "1 block selected" : `${selectedRoots.length} blocks selected`}
          </span>
          {/* A draft has nothing to save, so no saving indicator. */}
          {!draft && (statusSlot ? createPortal(statusText, statusSlot) : <div className="editor-status">{statusText}</div>)}
          {draft && uploading > 0 && <div className="editor-status">{statusText}</div>}
          {uploadErrors.length > 0 && (
            <Alert severity="error" role="alert" onClose={() => setUploadErrors([])}>
              {uploadErrors.join(". ")}.
            </Alert>
          )}
          {error && (
            <Alert severity="error" role="alert">
              {error}
            </Alert>
          )}
          {page.title && (
            <Typography variant={titleVariant} gutterBottom={titleGutterBottom}>
              <EditableText block={root} placeholder="Untitled" ariaLabel="Title" />
            </Typography>
          )}
          {afterTitle}
          {!hideBody && decided && (
            <div className="decision-alert">
              <Alert
                severity={decided.failed ? "error" : "success"}
                role={decided.failed ? "alert" : "status"}
                onClose={() => setDecided(null)}
                actions={
                  decided.undo && (
                    <Button
                      size="small"
                      variant="text"
                      disabled={deciding}
                      onClick={() => void sendDecision({ intent: "reopen", id: decided.undo! })}
                    >
                      Undo
                    </Button>
                  )
                }
              >
                {decided.message}
              </Alert>
            </div>
          )}
          {reviewing && (
            <div className="suggestions-bar" ref={reviewBarRef}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="body2" color="text.secondary">
                  {`${suggestionCount(suggestions.views.length)} to review`}
                </Typography>
                <Button size="small" variant="text" ariaLabel="Previous suggestion" onClick={() => stepSuggestion(-1)}>
                  Previous
                </Button>
                <Button size="small" variant="text" ariaLabel="Next suggestion" onClick={() => stepSuggestion(1)}>
                  Next
                </Button>
                <span className="visually-hidden" aria-live="polite">
                  {announced}
                </span>
              </Stack>
              {suggestions.views.length > 1 && (
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    variant="text"
                    disabled={deciding}
                    onClick={() => void sendDecision({ intent: "reject-all", pageId: page.pageId })}
                  >
                    Reject all
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={deciding}
                    onClick={() => void sendDecision({ intent: "approve-all", pageId: page.pageId })}
                  >
                    Approve all
                  </Button>
                </Stack>
              )}
            </div>
          )}
          <div className="page-body" hidden={hideBody}>
          {outline && !hideBody && <PageOutline headings={headings} suggestions={sectionCounts} onGoTo={goToHeading} />}
          {outline && !hideBody && <JumpToHeading headings={headings} suggestions={sectionCounts} onGoTo={goToHeading} />}
          <div className="editor-body">
            {root.children.length === 0 ? (
              <button
                type="button"
                className="editor-empty"
                onClick={() => {
                  editor.setSelection(caret(state.rootId, 0));
                  editor.enter();
                  restoreSelection.current = true;
                }}
              >
                <Typography color="text.secondary">{emptyText}</Typography>
              </button>
            ) : (
              <>
                <EditorBlocks state={state} ids={root.children} closed={closed} references={page.references} actions={actions} />
                {/* Below the last block: a click writes on, in a trailing empty paragraph (added if needed). */}
                {!draft && page.surface !== "comment" && (
                  <div
                    className="editor-tail"
                    aria-hidden="true"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      editor.appendParagraph();
                      restoreSelection.current = true;
                    }}
                  />
                )}
              </>
            )}
          </div>
          </div>

          {vimOn && <div ref={vimCursorRef} className="vim-cursor" aria-hidden="true" />}
          {vimOn && !hideBody && (
            <div className="vim-mode" aria-live="polite">
              <Chip size="small" variant="outlined" label={`${VIM_MODE_LABEL[vimMode]} · ?`} onClick={() => setVimHelp(true)} />
            </div>
          )}
          {vimOn && (
            <VimHelp
              open={vimHelp}
              onClose={() => {
                setVimHelp(false);
                // Back to the editor, where the cursor was.
                restoreSelection.current = true;
              }}
            />
          )}

          <InlineCommandMenu
            id={SLASH_MENU_ID}
            open={slash !== null}
            anchorRect={slash?.anchor ?? null}
            ariaLabel={slash?.kind === "page" ? "Mention a page" : "Turn into"}
            options={slashOptions.map(({ value, label, description }) => ({
              value,
              label,
              ...(description ? { description } : {}),
            }))}
            activeValue={slash?.active ?? null}
            onActiveValueChange={(value) => slash && setSlash({ ...slash, active: value })}
            onSelect={(value) => {
              const item = slashOptions.find((c) => c.value === value);
              if (item) applySlashRef.current?.(item);
            }}
            onDismiss={() => setSlash(null)}
            emptyText={slash?.kind === "page" ? (found === null ? "Searching…" : "No page matches") : "No matching blocks"}
          />
          <FormatBar
            bar={bar}
            rect={formatBar?.rect ?? null}
            placement={typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches ? "bottom" : "top"}
            typeLabel={barTypeLabel}
            types={barTypes}
            onMark={(mark) => fromBar(() => editor.toggleMark(mark))}
            onLink={barLink}
            onDismiss={() => setFormatBar(null)}
            onTypesClosed={() =>
              requestAnimationFrame(() => {
                placeSelection();
                showFormatBarRef.current();
              })
            }
          />
          <HoverCard
            open={linkCard !== null}
            anchorRect={linkCard?.rect ?? null}
            ariaLabel="Link"
            onPointerEnter={cardTimers.cancelClose}
            onPointerLeave={() => cardTimers.close(() => setLinkCard(null))}
            onDismiss={() => setLinkCard(null)}
          >
            {linkCard && (
              // Pressing a button keeps the caret and selection in the text.
              <div onMouseDown={(event) => event.preventDefault()}>
                <Stack spacing={1}>
                  <Typography variant="body2" noWrap>
                    {linkCard.label}
                  </Typography>
                  <Stack direction="row" spacing={1}>
                    <Button size="small" variant="text" onClick={() => openLink(linkCard)}>
                      Open
                    </Button>
                    {linkCard.mention ? (
                      <>
                        <Button size="small" variant="text" onClick={() => editMentionLabel(linkCard)}>Edit label</Button>
                        <Button size="small" variant="text" onClick={() => { editor.setSelection(caret(linkCard.blockId, linkCard.start)); editor.setMentionLabel(null); restoreSelection.current = true; setLinkCard(null); }}>Reset to title</Button>
                      </>
                    ) : (
                      <>
                        <Button size="small" variant="text" onClick={() => editLink(linkCard)}>Edit</Button>
                        <Button size="small" variant="text" color="error" onClick={() => removeLink(linkCard)}>Remove</Button>
                      </>
                    )}
                  </Stack>
                </Stack>
              </div>
            )}
          </HoverCard>
          <input
            ref={fileInputRef}
            type="file"
            accept={IMAGE_ACCEPT}
            multiple
            hidden
            aria-hidden="true"
            tabIndex={-1}
            data-testid="image-picker"
            onChange={(event) => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = "";
              const at = pickedFor.current;
              pickedFor.current = null;
              if (at) void addImages(files, at);
            }}
          />
          {altFor && (
            <TextDialog
              title="Alt text"
              label="Describe the image"
              helperText="Read out by screen readers, and shown when the image can't load."
              initial={altFor.alt}
              onDone={(alt) => {
                setAltFor(null);
                if (alt !== undefined) editor.setImageAlt(altFor.id, alt);
                // The dialog hands focus back as it closes; the editor takes it back after, for its keys (undo).
                requestAnimationFrame(placeSelection);
              }}
            />
          )}
          {zoomed && (
            <ImageViewer
              open
              src={zoomed.src}
              alt={zoomed.alt}
              onClose={() => {
                setZoomed(null);
                // As with the alt text dialog: focus goes back to the button first, then to the editor, for its keys.
                requestAnimationFrame(placeSelection);
              }}
            />
          )}
          {labelFor && (
            <TextDialog
              title="Mention label"
              label="Label"
              helperText="Shown in place of the title. Leave it empty to show the title."
              initial={labelFor.label}
              onDone={(label) => {
                setLabelFor(null);
                if (label !== undefined) {
                  editor.setSelection(labelFor.selection);
                  editor.setMentionLabel(label);
                }
                // The dialog hands focus back as it closes; the editor takes it back after.
                requestAnimationFrame(placeSelection);
              }}
            />
          )}
          {linkFor && (
            <LinkDialog
              initial={linkFor.href}
              onDone={(href) => {
                setLinkFor(null);
                if (href === undefined) return;
                editor.setSelection(linkFor.selection);
                editor.setLink(href);
                restoreSelection.current = true;
              }}
            />
          )}
          {blocker.state === "blocked" && (
            <Dialog
              open
              title="Leave without saving?"
              onClose={() => blocker.reset()}
              cancelAction={{ label: "Stay", onClick: () => blocker.reset() }}
              confirmAction={{ label: "Leave", onClick: () => blocker.proceed() }}
            >
              <Stack spacing={1}>
                <Typography>Some edits haven't been saved yet. If you leave now they'll be lost.</Typography>
              </Stack>
            </Dialog>
          )}
        </div>
        </ImageSourceContext.Provider>
        </BlockSelectionContext.Provider>
        </SuggestionBadgesContext.Provider>
      </SuggestionsContext.Provider>
    </MentionTargetsContext.Provider>
  );
}
