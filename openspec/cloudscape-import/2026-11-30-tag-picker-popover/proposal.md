## Why

The tag picker is an always-visible input with the tags inside it, so it reads like a search box under every title (feedback on the "Kiro Agents" page). Tags should read as a list, with adding as a deliberate step.

## What Changes

- Under the title: the page's tags as a list of removable tokens (after a task's fixed kind token), then an "Add tag" button. Removing a token still saves at once.
- "Add tag" opens a popover with the tag search (the same suggestions, and the typed text offered as "Add tag …"). Tags chosen there collect as tokens in the search and aren't saved yet.
- Two round icon buttons in the popover: the check ("Add tags") saves the collected tags (and any text still typed) and closes it; the X ("Cancel") drops them and closes it. Closing the popover any other way also drops them.
- A refused tag shows its message under the tag list.

## Capabilities

### Modified Capabilities
- `page-tags`: the tag picker.

## Non-goals

- Removing tags through the popover, or confirming removals.
- Anything else on the out-of-scope list of the tags task (rename, merge, browse, filters).

## Cloudscape gaps

None: a `TokenGroup` for the list, a `Popover` (custom trigger: a normal `Button` with the add icon) holding an `Autosuggest` in token mode, and icon-only `Button`s (primary with the check icon, normal with the close icon), which are round in the visual refresh.

## Impact

- `app/components/tag-picker.tsx`; `tests/e2e/page-tags.spec.ts`.
