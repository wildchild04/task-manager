import { Alert, Autosuggest, Button, Chip, Dialog, Stack, Typography } from "@wildchild/design-system";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import { useRevalidator } from "react-router";

import { isKindTag, normalizeTag, TagError } from "~/domain/tags/tags";

import { withBase } from "../lib/base-path";
import type { PageTagsResult, PageTagsView } from "../lib/page-tags.server";
import { useHydrated } from "../lib/use-hydrated";

type Change = { add?: string[]; remove?: string[] };

async function postTags(pageId: string, change: Change): Promise<PageTagsResult> {
  try {
    const response = await fetch(withBase("/api/page-tags"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pageId, ...change }),
    });
    return (await response.json()) as PageTagsResult;
  } catch {
    return { ok: false, message: "The server couldn't be reached; try again" };
  }
}

/**
 * A page's tags, under its title: a task's kind first (fixed), then the tags,
 * removed with their ✕, and "Add tag". Read-only until the page is interactive.
 */
export function TagPicker({ view }: { view: PageTagsView }) {
  const hydrated = useHydrated();
  const revalidator = useRevalidator();
  const [adding, setAdding] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const save = async (change: Change) => {
    const result = await postTags(view.pageId, change);
    if (result.ok) await revalidator.revalidate();
    return result;
  };
  const remove = async (tag: string) => {
    const result = await save({ remove: [tag] });
    setFailure(result.ok ? null : result.message);
  };

  return (
    <div role="group" aria-label="Tags" className="tag-picker">
      <Stack direction="row" spacing={1} alignItems="center" useFlexGap wrap="wrap">
        <Typography variant="body2" color="text.secondary">
          Tags
        </Typography>
        {view.kind && <Chip label={view.kind} size="small" color="tertiary" />}
        {view.tags.map((tag) => (
          <Chip key={tag} label={tag} size="small" variant="outlined" {...(hydrated ? { onDelete: () => void remove(tag) } : {})} />
        ))}
        {hydrated && (
          <Button size="small" variant="text" onClick={() => setAdding(true)}>
            Add tag
          </Button>
        )}
      </Stack>
      {failure && (
        <Typography variant="body2" color="error">
          {failure}
        </Typography>
      )}
      {adding && <AddTagsDialog suggestions={view.suggestions} save={(add) => save({ add })} onClose={() => setAdding(false)} />}
    </div>
  );
}

/** A search box that takes the focus when it appears. (The dialog shows its content after its own first effects.) */
function FocusedAutosuggest(props: Omit<ComponentProps<typeof Autosuggest>, "ref">) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.querySelector("input")?.focus(), []);
  return <Autosuggest {...props} ref={ref} />;
}

/**
 * Collects tags, by choosing a suggestion or typing one and pressing Enter.
 * "Add tags" saves them, with any text still typed; closing drops them.
 */
function AddTagsDialog({
  suggestions,
  save,
  onClose,
}: {
  suggestions: readonly string[];
  save: (tags: string[]) => Promise<PageTagsResult>;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [collected, setCollected] = useState<string[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A new search box after each tag: its list closes, instead of covering the buttons.
  const [round, setRound] = useState(0);

  /** The collected tags with one more, or `undefined` (saying why) when it can't be a tag. */
  const withTag = (value: string): string[] | undefined => {
    try {
      const tag = normalizeTag(value);
      // A page has one kind of document: the last one chosen.
      return [...collected.filter((other) => other !== tag && !(isKindTag(tag) && isKindTag(other))), tag];
    } catch (error) {
      if (!(error instanceof TagError)) throw error;
      setFailure(error.message);
      return undefined;
    }
  };
  const collect = (value: string) => {
    const tags = withTag(value);
    if (!tags) return;
    setCollected(tags);
    setText("");
    setFailure(null);
    setRound((n) => n + 1);
  };
  const submit = async () => {
    const tags = text.trim() ? withTag(text) : collected;
    if (!tags) return;
    setBusy(true);
    const result = await save(tags);
    if (result.ok) {
      onClose();
      return;
    }
    setFailure(result.message);
    setBusy(false);
  };

  const typed = text.trim().replace(/\s+/g, " ").toLowerCase();
  const matches = suggestions.filter((tag) => tag.includes(typed) && !collected.includes(tag));
  const options = matches.map((tag) => ({ value: tag, label: tag }));
  if (typed && !matches.includes(typed) && !collected.includes(typed)) options.push({ value: typed, label: `Add tag “${typed}”` });

  return (
    <Dialog
      open
      title="Add tags"
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      cancelAction={{ label: "Cancel", onClick: onClose }}
      confirmAction={{
        label: busy ? "Saving…" : "Add tags",
        disabled: busy || (collected.length === 0 && !typed),
        onClick: () => void submit(),
      }}
    >
      <Stack spacing={2}>
        <div
          onKeyDown={(event) => {
            // Enter on a highlighted suggestion is the list's own; otherwise it takes the typed text.
            if (event.key !== "Enter" || event.defaultPrevented || event.nativeEvent.isComposing || !typed) return;
            event.preventDefault();
            collect(text);
          }}
        >
          <FocusedAutosuggest
            key={round}
            label="Find or add a tag"
            placeholder="Find or add a tag"
            value={text}
            onChange={(value) => {
              setText(value);
              setFailure(null);
            }}
            options={options}
            onSelect={collect}
            noResultsText="Type a tag"
          />
        </div>
        {failure && (
          <Alert severity="error" role="alert">
            {failure}
          </Alert>
        )}
        <div role="group" aria-label="Tags to add" className="tags-to-add">
          <Stack direction="row" spacing={1} alignItems="center" useFlexGap wrap="wrap">
            {collected.map((tag) => (
              <Chip key={tag} label={tag} size="small" onDelete={() => setCollected(collected.filter((other) => other !== tag))} />
            ))}
          </Stack>
        </div>
      </Stack>
    </Dialog>
  );
}
