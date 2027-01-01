## Why

The sample data doesn't show the newer features: diffs, diagrams, image zoom, mention labels, templates, or a second project to move tasks to.

## What Changes

- `db:seed` adds demo pages, two templates and a second project.
- Each part of the sample data is added when missing, and the command lists what it added.

## Capabilities

### Modified Capabilities
- `dev-data`: "Feature demo pages".

## Non-goals

- Changing sample data that's already there.

## External dependencies

None.

## Impact

- `scripts/{seed,seed-data,demo-pages,demo-image}.ts`, `tests/app/seed.test.ts`, `README.md`, `AGENTS.md`.
