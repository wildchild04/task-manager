## Why

Bug: on a task's Description tab, the "Suggestion approved" (or rejected) confirmation sits 1px under the tabs' line, touching it, and close to the content below.

## What Changes

- The confirmation after approving or rejecting a suggestion gets space above (12px) and below (8px), on task descriptions and pages alike.

## Capabilities

### Modified Capabilities
- `agent-suggestions`: the confirmation with Undo is spaced from what's around it.

## Non-goals

- Other alerts in the editor (upload errors, refused edits).
- Changing the confirmation's text, timing or Undo.

## Cloudscape gaps

None: it stays Cloudscape's Alert; the space is a wrapper's margin, as Cloudscape's Alert takes no margin of its own.

## Impact

- `app/editor/page-editor.tsx` (wrapper), `app/app.css` (`.decision-alert`). An e2e test measuring the gap under the tabs.
