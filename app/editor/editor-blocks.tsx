import { Button, Checkbox, CodeEditorSurface, Divider, IconButton, Menu, Typography } from "@wildchild/design-system";
import { createContext, memo, type ReactNode, useContext, useLayoutEffect, useRef, useState } from "react";

import {
  CalloutFrame,
  HeadingText,
  ImageFrame,
  PageLink,
  ReferenceBlockView,
  SuggestionBox,
  SuggestionsContext,
  TableFrame,
} from "../blocks/block-view";
import { MentionTargetsContext } from "../blocks/rich-text";
import { SuggestionBadges } from "../components/suggestion-badge";
import { CodeHighlight } from "../blocks/code-highlight";
import { isMermaid, MermaidDiagram } from "../blocks/mermaid-diagram";
import type { ReferenceView } from "../blocks/view-model";
import { CALLOUT_TONES, type CalloutTone, type ImageProps } from "~/domain/blocks/types";
import type { Editor } from "~/editor/editor";
import type { EditorBlock, EditorState } from "~/editor/editor-state";
import { plain } from "~/editor/rich-text";
import { cellPosition } from "~/editor/tables";
import { headingAnchor } from "~/editor/outline";
import { renderRichText } from "./dom-caret";

/** A command in a block's handle menu; with `items`, choosing it opens those instead (a submenu). */
export type HandleMenuItem = { value: string; label: string; disabled?: boolean; onClick: () => void; items?: HandleMenuItem[] };

/** What a block's handle does, provided by the page editor. */
export type HandleActions = {
  /** Selects the block, keeping a block selection it's part of; with `extend`, extends the selection to it. */
  select: (id: string, extend: boolean) => void;
  /** The handle menu's commands for the current selection (`id` is the handle's block). */
  menu: (id: string) => HandleMenuItem[];
  /** The "+": adds a block after (or before) the block and opens the slash menu on it. */
  add: (id: string, side: "before" | "after") => void;
  /** A pointer went down on the handle: it may become a drag, and then `onStart` is called (so the click that follows is ignored). */
  startDrag: (id: string, event: PointerEvent, onStart: () => void) => void;
  /** Shows an image block's picture over the whole window. */
  zoom: (id: string, image: { src: string; alt: string }) => void;
  /** Puts focus back where the editor's selection is (after the menu closes). */
  refocus: () => void;
};

/** Which blocks are selected (the roots of a block selection), and the blocks' handles, if they have any. */
export type BlockSelectionView = { selected: ReadonlySet<string>; handles: HandleActions | null };

export const BlockSelectionContext = createContext<BlockSelectionView>({ selected: new Set(), handles: null });

/** Where an image block's picture loads from: its uploaded item's URL, or its external URL. */
export const ImageSourceContext = createContext<(image: ImageProps) => string | undefined>((image) =>
  "url" in image ? image.url : undefined,
);

/** An image: not text, so the caret never stops in it; selected, moved and deleted as a block. */
function ImageBlock({ block }: { block: EditorBlock }) {
  const image = block.props as ImageProps;
  const src = useContext(ImageSourceContext)(image);
  const { handles } = useContext(BlockSelectionContext);
  const alt = image.alt ?? "";
  return (
    <BlockFrame block={block} readOnly>
      {handles && src && (
        <span className="block-zoom" onMouseDown={(event) => event.preventDefault()}>
          <IconButton ariaLabel="Zoom" icon="zoom_in" size="small" onClick={() => handles.zoom(block.id, { src, alt })} />
        </span>
      )}
      <ImageFrame src={src} alt={alt} />
    </BlockFrame>
  );
}

/** The handle beside a block: drag it to move the block (or the selection); click it for the block's commands. */
function BlockHandle({ id, actions }: { id: string; actions: HandleActions }) {
  const [menu, setMenu] = useState<{ anchor: HTMLElement; items: HandleMenuItem[] } | null>(null);
  const dragged = useRef(false);
  return (
    <span
      className="block-handle"
      contentEditable={false}
      // The caret (or the editor's focus) stays where it is.
      onMouseDown={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        dragged.current = false;
        actions.startDrag(id, event.nativeEvent, () => {
          dragged.current = true;
        });
      }}
    >
      <IconButton
        ariaLabel="Drag to move, or open block actions"
        icon="drag_indicator"
        size="small"
        onClick={(event) => {
          if (dragged.current) return;
          actions.select(id, event.shiftKey);
          if (!event.shiftKey) setMenu({ anchor: event.currentTarget, items: actions.menu(id) });
        }}
      />
      <Menu
        dense
        open={menu !== null}
        anchorEl={menu?.anchor ?? null}
        options={menu?.items ?? []}
        onClose={(_, reason) => {
          // Choosing an item closes the menu too, after `onSelect` has handled it (and maybe opened a submenu).
          if (reason === "itemClick") return;
          setMenu(null);
          // The menu hands focus back to the handle as it closes; the editor takes it back after.
          requestAnimationFrame(actions.refocus);
        }}
        onSelect={(value) => {
          const chosen = menu?.items.find((item) => item.value === value);
          // A submenu opens in the menu's place, at the same handle.
          if (chosen?.items && menu) return setMenu({ anchor: menu.anchor, items: chosen.items });
          setMenu(null);
          requestAnimationFrame(actions.refocus);
        }}
      />
    </span>
  );
}

/**
 * The outer element of a block in the editor: it carries the block's ID for
 * selecting, moving and dropping, and shows when the block is selected.
 */
function BlockFrame({
  block,
  id = block?.id,
  as: Tag = "div",
  className,
  readOnly,
  children,
}: {
  block?: EditorBlock;
  id?: string;
  as?: "div" | "li";
  className?: string;
  /** The block has no text of its own (dividers, sub-pages, references, suggestions). */
  readOnly?: boolean;
  children: ReactNode;
}) {
  const { selected, handles } = useContext(BlockSelectionContext);
  return (
    <Tag
      className={className ? `editor-block ${className}` : "editor-block"}
      id={block?.type === "heading" ? headingAnchor(block.id) : undefined}
      data-block={id}
      data-selected={id !== undefined && selected.has(id) ? "true" : undefined}
      contentEditable={readOnly ? false : undefined}
    >
      {handles && id !== undefined && (
        <span className="block-add" contentEditable={false} onMouseDown={(event) => event.preventDefault()}>
          <IconButton
            ariaLabel="Add a block below (Alt+click: above)"
            icon="add"
            size="small"
            onClick={(event) => handles.add(id, event.altKey ? "before" : "after")}
          />
        </span>
      )}
      {handles && id !== undefined && <BlockHandle id={id} actions={handles} />}
      {id !== undefined && <SuggestionBadges blockId={id} />}
      {children}
    </Tag>
  );
}

/**
 * One block's editable text. React renders only the element; its content is
 * drawn by `renderRichText` whenever the block's content changes, so React
 * never reconciles text the browser is editing.
 */
export const EditableText = memo(function EditableText({
  block,
  placeholder,
  ariaLabel,
}: {
  block: EditorBlock;
  placeholder?: string;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const mentions = useContext(MentionTargetsContext);
  const removing = useContext(SuggestionsContext).removing?.has(block.id);
  useLayoutEffect(() => {
    if (ref.current) renderRichText(ref.current, block.content, mentions);
  }, [block.content, mentions]);
  return (
    <span
      ref={ref}
      className={removing ? "editable suggestion-removing" : "editable"}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label={ariaLabel}
      data-block-id={block.id}
      data-type={block.type}
      data-placeholder={placeholder}
    />
  );
});

/** What block components need from the editor. */
export type BlockActions = {
  toggleTodo: (id: string) => void;
  toggleOpen: (id: string) => void;
  /**
   * Runs an editor command from a block's own controls (table, code and callout menus), then puts the caret back
   * where the command left it; with `restore` false the caret stays put (it's elsewhere on the page).
   */
  run: (command: (editor: Editor) => unknown, restore?: boolean) => void;
  /** Reads from the editor without changing anything (where the caret is, for a menu about to open). */
  peek: <T>(read: (editor: Editor) => T) => T;
};

type BlockProps = {
  state: EditorState;
  block: EditorBlock;
  closed: ReadonlySet<string>;
  references: Record<string, ReferenceView>;
  actions: BlockActions;
};

/** Nested blocks. Under a toggle or todo they line up with its text, past the arrow or checkbox. */
function Children({ gutter, ...props }: Omit<BlockProps, "block"> & { ids: readonly string[]; gutter?: boolean }) {
  if (props.ids.length === 0) return null;
  return (
    <div className={gutter ? "block-children editor-gutter-children" : "block-children"}>
      <EditorBlocks {...props} />
    </div>
  );
}

const EditorBlock = memo(function EditorBlock(props: BlockProps) {
  const { block, state, closed, references, actions } = props;
  const children = <Children {...props} ids={block.children} gutter={block.type === "toggle" || block.type === "todo"} />;
  const text = <EditableText block={block} />;

  switch (block.type) {
    case "paragraph": {
      const inToggle = block.parentId !== null && state.blocks[block.parentId]?.type === "toggle";
      return (
        <BlockFrame block={block}>
          <Typography>
            <EditableText
              block={block}
              placeholder={inToggle ? "Inside the toggle. Write, or type / for blocks" : "Write, or type / for blocks"}
            />
          </Typography>
          {children}
        </BlockFrame>
      );
    }
    case "heading":
      return (
        <BlockFrame block={block}>
          <HeadingText level={Number(block.props.level ?? 1)}>
            <EditableText block={block} placeholder={`Heading ${String(block.props.level ?? 1)}`} />
          </HeadingText>
          {children}
        </BlockFrame>
      );
    case "bulleted_list_item":
    case "numbered_list_item":
      return (
        <BlockFrame block={block} as="li">
          <Typography>{text}</Typography>
          {children}
        </BlockFrame>
      );
    case "todo":
      return (
        <BlockFrame block={block}>
          <div className={block.props.checked ? "editor-row editor-done" : "editor-row"}>
            <span contentEditable={false} className="editor-gutter editor-gutter-todo">
              <Checkbox
                checked={block.props.checked === true}
                onChange={() => actions.toggleTodo(block.id)}
                ariaLabel={block.props.checked ? "Uncheck" : "Check"}
              />
            </span>
            <Typography>
              <EditableText block={block} placeholder="To-do" />
            </Typography>
          </div>
          {children}
        </BlockFrame>
      );
    case "toggle": {
      const open = !closed.has(block.id);
      return (
        <BlockFrame block={block} className="editor-toggle">
          <div className="editor-row">
            <span contentEditable={false} className="editor-gutter editor-gutter-toggle">
              <IconButton
                ariaLabel={open ? "Close toggle" : "Open toggle"}
                icon={open ? "chevron_down" : "chevron_right"}
                size="small"
                onClick={() => actions.toggleOpen(block.id)}
              />
            </span>
            <Typography>
              <EditableText block={block} placeholder="Toggle" />
            </Typography>
          </div>
          {open && children}
        </BlockFrame>
      );
    }
    case "quote":
      return (
        <BlockFrame block={block}>
          <Typography variant="blockquote">
            <EditableText block={block} placeholder="Quote" />
          </Typography>
          {children}
        </BlockFrame>
      );
    case "divider":
      return (
        <BlockFrame block={block} readOnly>
          <Divider />
        </BlockFrame>
      );
    case "image":
      return <ImageBlock block={block} />;
    case "page":
      return (
        <BlockFrame block={block} readOnly>
          <PageLink id={block.id} title={block.content} />
        </BlockFrame>
      );
    case "reference":
      return (
        <BlockFrame block={block} readOnly>
          <ReferenceBlockView target={references[block.id] ?? { status: "missing" }} />
        </BlockFrame>
      );
    case "suggestion":
      return <SuggestionBlock id={block.id} />;
    case "table":
      return <TableBlock state={state} table={block} actions={actions} />;
    case "code":
      return <CodeBlockEditor block={block} actions={actions} />;
    case "callout":
      return (
        <BlockFrame block={block} className="editor-callout">
          <CalloutFrame
            tone={(block.props.tone as CalloutTone) ?? "default"}
            emoji={<CalloutStyleButton id={block.id} emoji={String(block.props.emoji ?? "💡")} actions={actions} />}
          >
            <Typography>
              <EditableText block={block} placeholder="Callout" />
            </Typography>
            {children}
          </CalloutFrame>
        </BlockFrame>
      );
    default:
      return null;
  }
});

/** A suggestion in the editor: its box, drawn from the page's suggestion views; its blocks are never edited here. */
function SuggestionBlock({ id }: { id: string }) {
  const suggestion = useContext(SuggestionsContext).byId?.[id];
  return (
    <BlockFrame id={id} readOnly>
      {suggestion && <SuggestionBox suggestion={suggestion} />}
    </BlockFrame>
  );
}

type MenuItem = { value: string; label: ReactNode; disabled?: boolean; onClick: () => void };

/** A button that opens a menu of commands, keeping the caret where it was. */
function CommandMenu({
  label,
  ariaLabel,
  button,
  options,
  className,
  onOpenChange,
}: {
  className?: string;
  /** Told when the menu opens and closes (a table marks the cell its commands act on meanwhile). */
  onOpenChange?: (open: boolean) => void;
  label?: ReactNode;
  ariaLabel: string;
  button?: "text" | "icon";
  /** The commands, or a function giving them when the menu opens (to reflect where the caret is then). */
  options: MenuItem[] | (() => MenuItem[]);
}) {
  const [menu, setMenu] = useState<{ anchor: HTMLElement; items: MenuItem[] } | null>(null);
  const open = (anchor: HTMLElement) => {
    // The menu gives focus back to what had it when it opened. With the caret in another block, that would scroll the
    // page to it on close: the menu's own button takes focus instead. In this block, the caret keeps it.
    const block = anchor.closest("[data-block]");
    if (!block?.contains(document.activeElement)) anchor.focus({ preventScroll: true });
    setMenu({ anchor, items: typeof options === "function" ? options() : options });
    onOpenChange?.(true);
  };
  const close = () => {
    setMenu(null);
    onOpenChange?.(false);
  };
  return (
    <span className={className} contentEditable={false} onMouseDown={(event) => event.preventDefault()}>
      {button === "icon" ? (
        <IconButton ariaLabel={ariaLabel} icon="menu" size="small" onClick={(event) => open(event.currentTarget)} />
      ) : (
        <Button size="small" variant="text" ariaLabel={ariaLabel} onClick={(event) => open(event.currentTarget)}>
          {label}
        </Button>
      )}
      <Menu
        dense
        open={menu !== null}
        anchorEl={menu?.anchor ?? null}
        options={menu?.items ?? []}
        onClose={close}
        onSelect={close}
      />
    </span>
  );
}

/**
 * A table: each cell's editable text in the table frame, and under it adding
 * a row or a column and a menu for the row and column the caret is in.
 */
function TableBlock({ state, table, actions }: { state: EditorState; table: EditorBlock; actions: BlockActions }) {
  const removing = useContext(SuggestionsContext).removing?.has(table.id);
  const rows = table.children.map((rowId) => ({
    id: rowId,
    cells: (state.blocks[rowId]?.children ?? []).map((cellId) => ({
      id: cellId,
      content: state.blocks[cellId] ? <EditableText block={state.blocks[cellId]} ariaLabel="Cell" /> : null,
    })),
  }));
  /** Runs a command on the caret's row and column, if the caret is in this table. */
  const atCaret = (command: (editor: Editor, at: { rowId: string; column: number }) => unknown) =>
    actions.run((editor) => {
      const at = cellPosition(editor.state, editor.selection.blockId);
      if (at?.tableId === table.id) command(editor, at);
    });
  /**
   * The table menu as it opens: the commands on a row or column act on the caret's cell, so without the caret in
   * this table they're disabled, with a line saying so.
   */
  const tableMenu = (items: MenuItem[]): MenuItem[] => {
    const inTable = actions.peek((editor) => cellPosition(editor.state, editor.selection.blockId)?.tableId === table.id);
    if (inTable) return items;
    const caretItems = new Set(["row-above", "row-below", "col-left", "col-right", "row-up", "row-down", "col-left-move", "col-right-move", "row-delete", "col-delete"]);
    return [
      { value: "hint", label: "Click a cell first", disabled: true, onClick: () => {} },
      ...items.map((item) => (caretItems.has(item.value) ? { ...item, disabled: true } : item)),
    ];
  };
  /**
   * While the table menu is open, the cell its row and column commands act on (the caret's) is marked, so it's clear
   * which row and column they'll change. The cell's frame belongs to the design system's table: it's marked in the DOM.
   */
  const markTarget = (open: boolean) => {
    const marked = document.querySelectorAll(`[data-block="${CSS.escape(table.id)}"] [data-menu-target]`);
    for (const element of marked) element.removeAttribute("data-menu-target");
    if (!open) return;
    const cellId = actions.peek((editor) =>
      cellPosition(editor.state, editor.selection.blockId)?.tableId === table.id ? editor.selection.blockId : null,
    );
    if (!cellId) return;
    document.querySelector(`[data-block-id="${CSS.escape(cellId)}"]`)?.closest("td, th")?.setAttribute("data-menu-target", "true");
  };
  /** Runs a command on the whole table; with the caret in another block, the caret stays there and the page doesn't scroll to it. */
  const onTable = (command: (editor: Editor) => unknown) =>
    actions.run(command, actions.peek((editor) => cellPosition(editor.state, editor.selection.blockId)?.tableId === table.id));
  const toggle = (which: "headerRow" | "headerColumn", label: string) => ({
    value: which,
    label: `${table.props[which] ? "✓ " : ""}${label}`,
    onClick: () => onTable((editor) => editor.toggleTableHeader(table.id, which)),
  });
  return (
    <BlockFrame block={table} className={removing ? "editor-table suggestion-removing" : "editor-table"}>
      <TableFrame
        headerRow={table.props.headerRow === true}
        headerColumn={table.props.headerColumn === true}
        rows={rows}
        // Labelled buttons of our own: the table's built-in add controls are two identical "+" icons (reported as a design-system bug).
        tableActions={
          <span contentEditable={false} className="editor-table-actions">
            <Button size="small" variant="text" onClick={() => actions.run((editor) => editor.addTableRow(table.id))}>
              + Row
            </Button>
            <Button size="small" variant="text" onClick={() => actions.run((editor) => editor.addTableColumn(table.id))}>
              + Column
            </Button>
            <CommandMenu
              ariaLabel="Table actions"
              button="icon"
              onOpenChange={markTarget}
              options={() => tableMenu([
                {
                  value: "row-above",
                  label: "Insert row above",
                  onClick: () => atCaret((e, at) => e.addTableRow(table.id, { rowId: at.rowId, side: "before" })),
                },
                {
                  value: "row-below",
                  label: "Insert row below",
                  onClick: () => atCaret((e, at) => e.addTableRow(table.id, { rowId: at.rowId, side: "after" })),
                },
                {
                  value: "col-left",
                  label: "Insert column left",
                  onClick: () => atCaret((e, at) => e.addTableColumn(table.id, { column: at.column, side: "before" })),
                },
                {
                  value: "col-right",
                  label: "Insert column right",
                  onClick: () => atCaret((e, at) => e.addTableColumn(table.id, { column: at.column, side: "after" })),
                },
                { value: "row-up", label: "Move row up", onClick: () => atCaret((e, at) => e.moveTableRow(at.rowId, -1)) },
                { value: "row-down", label: "Move row down", onClick: () => atCaret((e, at) => e.moveTableRow(at.rowId, 1)) },
                {
                  value: "col-left-move",
                  label: "Move column left",
                  onClick: () => atCaret((e, at) => e.moveTableColumn(table.id, at.column, -1)),
                },
                {
                  value: "col-right-move",
                  label: "Move column right",
                  onClick: () => atCaret((e, at) => e.moveTableColumn(table.id, at.column, 1)),
                },
                { value: "row-delete", label: "Delete row", onClick: () => atCaret((e, at) => e.deleteTableRow(at.rowId)) },
                {
                  value: "col-delete",
                  label: "Delete column",
                  onClick: () => atCaret((e, at) => e.deleteTableColumn(table.id, at.column)),
                },
                toggle("headerRow", "Header row"),
                toggle("headerColumn", "Header column"),
                {
                  value: "table-delete",
                  label: "Delete table",
                  onClick: () => onTable((editor) => editor.deleteTable(table.id)),
                },
              ])}
            />
          </span>
        }
      />
    </BlockFrame>
  );
}

const CODE_LANGUAGES = ["", "ts", "tsx", "js", "json", "sh", "python", "go", "rust", "sql", "html", "css", "yaml", "md", "diff", "mermaid"];

/** A code block: its language, then its text in a monospace surface (plain text, lines kept). */
function CodeBlockEditor({ block, actions }: { block: EditorBlock; actions: BlockActions }) {
  const removing = useContext(SuggestionsContext).removing?.has(block.id);
  const language = String(block.props.language ?? "");
  const languages = CODE_LANGUAGES.includes(language) ? CODE_LANGUAGES : [...CODE_LANGUAGES, language];
  return (
    <BlockFrame block={block} className={removing ? "editor-code suggestion-removing" : "editor-code"}>
      <CodeEditorSurface
        wrap="on"
        ariaLabel={language ? `Code block, ${language}` : "Code block"}
        copyText={plain(block.content)}
        language={
          <span contentEditable={false}>
            <CommandMenu
              ariaLabel="Code language"
              label={language || "Plain text"}
              options={languages.map((value) => ({
                value: value || "plain",
                label: value || "Plain text",
                onClick: () => actions.run((editor) => editor.setCodeLanguage(block.id, value)),
              }))}
            />
          </span>
        }
      >
        <div className="editor-code-body">
          <div className="editor-code-highlight" aria-hidden="true">
            <CodeHighlight code={plain(block.content)} language={language} />
          </div>
          <EditableText block={block} placeholder="Code" ariaLabel={language ? `Code, ${language}` : "Code"} />
        </div>
        {isMermaid(language) && <MermaidDiagram code={plain(block.content)} />}
      </CodeEditorSurface>
    </BlockFrame>
  );
}

const CALLOUT_EMOJIS = ["💡", "ℹ️", "✅", "⚠️", "❗", "📌", "🔥", "📝"];

/** A callout's emoji, which opens its choice of emoji and tone. */
function CalloutStyleButton({ id, emoji, actions }: { id: string; emoji: string; actions: BlockActions }) {
  return (
    <CommandMenu
      className="callout-emoji-button"
      ariaLabel="Callout emoji and colour"
      label={emoji}
      options={[
        ...CALLOUT_EMOJIS.map((value) => ({
          value: `emoji-${value}`,
          label: value,
          onClick: () => actions.run((editor) => editor.setCalloutStyle(id, { emoji: value })),
        })),
        ...CALLOUT_TONES.map((tone) => ({
          value: `tone-${tone}`,
          label: `${tone[0]!.toUpperCase()}${tone.slice(1)} colour`,
          onClick: () => actions.run((editor) => editor.setCalloutStyle(id, { tone })),
        })),
      ]}
    />
  );
}

const listTags = { bulleted_list_item: "ul", numbered_list_item: "ol" } as const;
type ListType = keyof typeof listTags;
const listTypeOf = (block: EditorBlock): ListType | undefined => (block.type in listTags ? (block.type as ListType) : undefined);

/** Sibling blocks in order; consecutive list items of one kind share a list, as in the read-only view. */
export function EditorBlocks(props: Omit<BlockProps, "block"> & { ids: readonly string[] }) {
  const { ids, state } = props;
  const groups: EditorBlock[][] = [];
  for (const id of ids) {
    const block = state.blocks[id];
    if (!block) continue;
    const previous = groups.at(-1);
    const type = listTypeOf(block);
    if (type && previous && listTypeOf(previous[0]!) === type) previous.push(block);
    else groups.push([block]);
  }
  return (
    <>
      {groups.map((group) => {
        const type = listTypeOf(group[0]!);
        if (!type) return <EditorBlock key={group[0]!.id} {...props} block={group[0]!} />;
        const List = listTags[type];
        return (
          <List key={group[0]!.id} className="block-list">
            {group.map((block) => (
              <EditorBlock key={block.id} {...props} block={block} />
            ))}
          </List>
        );
      })}
    </>
  );
}
