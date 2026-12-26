import { Accordion, Chip, Dialog, Link, List, Stack, Switch, TableOfContents, TextField, Typography } from "@wildchild/design-system";
import { type KeyboardEvent as ReactKeyboardEvent, type MouseEvent, useEffect, useRef, useState } from "react";

import { currentHeading, headingAnchor, type OutlineHeading } from "~/editor/outline";
import { suggestionCount } from "~/editor/suggestion-marks";

/** Goes to a heading. Without it (before the page is interactive), the entries are ordinary links to it. */
type GoTo = (id: string) => void;

/** How many suggestions wait in each heading's section; headings without any are left out. */
type SectionCounts = ReadonlyMap<string, number>;

function CountChip({ count }: { count: number }) {
  return (
    <Chip
      size="small"
      color="warning"
      label={
        <>
          <span aria-hidden="true">{`✎ ${count}`}</span>
          <span className="visually-hidden">{suggestionCount(count)}</span>
        </>
      }
    />
  );
}

/**
 * A page's table of contents: a list beside the text on wide windows, a
 * folded "Contents" box above it on others (`app.css` shows one of them), with
 * how many suggestions each section has.
 * Nothing for a page with fewer than two headings.
 */
export function PageOutline({
  headings,
  suggestions,
  onGoTo,
}: {
  headings: readonly OutlineHeading[];
  suggestions: SectionCounts;
  onGoTo?: GoTo;
}) {
  const current = useCurrentHeading(headings);
  if (headings.length < 2) return null;
  const top = Math.min(...headings.map((heading) => heading.level));
  const choose = (id: string, event: MouseEvent) => {
    // Opening the link in a new tab stays the browser's.
    if (!onGoTo || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    onGoTo(id);
  };

  return (
    <>
      <div className="outline-rail">
        <div>
          <TableOfContents
            title="On this page"
            sticky={false}
            enableSmoothScroll={false}
            activeId={current ? headingAnchor(current) : undefined}
            // The component indents from level 2 on.
            items={headings.map(({ id, text, level }) => ({
              id: headingAnchor(id),
              // The component takes only text.
              label: suggestions.has(id) ? `${text} ✎ ${suggestions.get(id)}` : text,
              level: Math.min(6, level - top + 2) as OutlineHeading["level"],
            }))}
            onItemClick={(anchor, event) => {
              const heading = headings.find(({ id }) => headingAnchor(id) === anchor);
              if (heading) choose(heading.id, event);
            }}
          />
        </div>
      </div>
      <nav className="outline-box" aria-label="Contents">
        <Accordion
          items={[
            {
              id: "contents",
              title: "Contents",
              content: (
                <Stack spacing={1}>
                  {headings.map(({ id, text, level }) => (
                    <div key={id} style={{ paddingInlineStart: `${level - top}em` }}>
                      <Link href={`#${headingAnchor(id)}`} onClick={(event) => choose(id, event)}>
                        {text}
                      </Link>{" "}
                      {suggestions.has(id) && <CountChip count={suggestions.get(id)!} />}
                    </div>
                  ))}
                </Stack>
              ),
            },
          ]}
        />
      </nav>
    </>
  );
}

/** The heading whose section is at the top of the window, following scrolling and edits. */
function useCurrentHeading(headings: readonly OutlineHeading[]): string | null {
  const [current, setCurrent] = useState<string | null>(null);
  const ids = headings.map(({ id }) => id).join(" ");
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const elements = ids.split(" ").flatMap((id) => document.getElementById(headingAnchor(id)) ?? []);
      if (elements.length === 0) return setCurrent(null);
      // Where going to a heading leaves it (its scroll margin, below the top bar), and a little under.
      const line = parseFloat(getComputedStyle(elements[0]!).scrollMarginTop) + 8;
      const { scrollHeight } = document.documentElement;
      const atEnd = window.scrollY > 0 && window.scrollY + window.innerHeight >= scrollHeight - 2;
      const index = currentHeading(elements.map((element) => element.getBoundingClientRect().top), line, atEnd);
      setCurrent(elements[index]?.id.slice(headingAnchor("").length) ?? null);
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [ids]);
  return current;
}

/** Whether a dialog is over the page. (The mobile navigation is one too, always there but hidden.) */
export function dialogOpen(): boolean {
  const dialogs = [...document.querySelectorAll('[aria-modal="true"], .MuiModal-root')];
  return dialogs.some((dialog) => dialog.checkVisibility({ visibilityProperty: true }));
}

/** Cmd+Shift+O (Ctrl elsewhere) lists the page's headings, to filter by typing and go to one. */
export function JumpToHeading({
  headings,
  suggestions,
  onGoTo,
}: {
  headings: readonly OutlineHeading[];
  suggestions: SectionCounts;
  onGoTo: GoTo;
}) {
  const [open, setOpen] = useState(false);
  // Gone to once the dialog has closed, which gives the focus back to where it was.
  const chosen = useRef<string | null>(null);
  useEffect(() => {
    if (open || !chosen.current) return;
    onGoTo(chosen.current);
    chosen.current = null;
  }, [open, onGoTo]);

  const available = headings.length > 0;
  useEffect(() => {
    if (!available) return;
    // Before the editor and Vim mode see the key.
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || !event.shiftKey || event.altKey || event.key.toLowerCase() !== "o") return;
      event.preventDefault();
      event.stopPropagation();
      if (!dialogOpen()) setOpen(true);
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [available]);

  if (!open) return null;
  return (
    <Dialog open title="Jump to heading" onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
      <JumpList
        headings={headings}
        suggestions={suggestions}
        onChoose={(id) => {
          chosen.current = id;
          setOpen(false);
        }}
      />
    </Dialog>
  );
}

function JumpList({
  headings,
  suggestions,
  onChoose,
}: {
  headings: readonly OutlineHeading[];
  suggestions: SectionCounts;
  onChoose: GoTo;
}) {
  const [onlySuggestions, setOnlySuggestions] = useState(false);
  const [query, setQuery] = useState("");
  const fieldRef = useRef<HTMLDivElement>(null);
  useEffect(() => fieldRef.current?.querySelector("input")?.focus(), []);
  const needle = query.trim().toLowerCase();
  const found = headings.filter(
    ({ id, text }) => text.toLowerCase().includes(needle) && (!onlySuggestions || suggestions.has(id)),
  );

  /** The arrows move between the field and the rows, which are buttons. */
  const onArrow = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const stops = [...event.currentTarget.querySelectorAll<HTMLElement>('input:not([type="checkbox"]), [data-list-item-button]')];
    const next = stops[stops.indexOf(document.activeElement as HTMLElement) + (event.key === "ArrowDown" ? 1 : -1)];
    event.preventDefault();
    next?.focus();
  };

  return (
    <div onKeyDown={onArrow}>
      <Stack spacing={2}>
        <TextField
          ref={fieldRef}
          ariaLabel="Find a heading"
          placeholder="Find a heading"
          fullWidth
          size="small"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing || !found[0]) return;
            event.preventDefault();
            onChoose(found[0].id);
          }}
        />
        {(suggestions.size > 0 || onlySuggestions) && (
          <Switch size="small" label="Only sections with suggestions" checked={onlySuggestions} onChange={setOnlySuggestions} />
        )}
        {found.length > 0 ? (
          <List
            dense
            items={found.map(({ id, text, level }) => ({
              id,
              primary: text,
              secondary: suggestions.has(id) ? `H${level} · ✎ ${suggestionCount(suggestions.get(id)!)}` : `H${level}`,
              onClick: () => onChoose(id),
            }))}
          />
        ) : (
          <Typography variant="body2" color="text.secondary">
            No matches
          </Typography>
        )}
      </Stack>
    </div>
  );
}
