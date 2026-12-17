## Why

A page's header actions (the save icon, "Read one word at a time" and the delete button) are misaligned and unevenly spaced. The editor puts its save icon and reader button into an inline `<span>` slot, so they sit on the text baseline with no gap between them, while the delete button beside the slot gets SpaceBetween's 8 px gap and flex centring. The save icon is also mixed in with the buttons that act on the page, although it is mostly a status signal.

## What Changes

- The editor's status slot lays out its contents as a centred inline flex row with the same 8 px gap as the header's SpaceBetween (`xs`), so every header icon shares one vertical centre and the gaps are even.
- The save icon (a status signal) is set apart from the actions by a thin vertical separator. The actions (the reader button, then the route's own buttons such as Delete) follow it as one group. The separator shows only when the reader button does, so comment editors keep the save icon alone.
- On project home pages the status slot moves to the start of the header actions, so the signal comes first and New task, Close shift and Delete join the action group.

## Non-goals

- No change to what the save icon or the reader button do, their colours or their accessible names.
- No new buttons, and no change to comment editors' layout beyond the shared alignment.

## Cloudscape gaps

- Cloudscape has no vertical divider for a row of header actions: the separator is the app's own 1 px element in the `--app-divider` colour (Cloudscape's divider token), hidden from assistive technology.
- The status slot is a portal target filled by the editor, so it can't be a SpaceBetween item list: its row layout is the app's own CSS using the same 8 px spacing as SpaceBetween `xs`.

## Impact

- `app/editor/page-editor.tsx` (status content), `app/app.css` (slot and separator styles), `app/routes/page.tsx`, `app/routes/task.tsx`, `app/routes/project-home.tsx`, `app/routes/template.tsx`, `app/components/task-comments.tsx` (slot class, project home order).
- Specs: block-editor (new "Page header actions" requirement).
