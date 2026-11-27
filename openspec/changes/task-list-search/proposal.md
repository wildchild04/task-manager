## Why

Task lists, project-home tabs, and the home dashboard become difficult to scan as a project grows.

## What Changes

- Add native design-system search fields to every task-list page. The title, displayed state, and chore urgency are matched case-insensitively; the `q` query parameter makes a search reloadable and shareable alongside the existing state filter.
- Use the existing task creation dialog for every list, including work and explorations, instead of overloading the former quick-add row as a search input.
- Add `q`-backed task-tab search on project homes, covering active and completed items.
- Add local search fields to Needs attention, Waiting for review, and Recently edited. Needs attention now exposes all items to the screen so its limit is applied after a search.

## Capability

- Modified: `project-screens`

## Non-goals

- Advanced property expressions, saved filters, and server-side content search.
