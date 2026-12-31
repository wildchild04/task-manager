## Why

The seeded tasks are made in one moment by the human, so their History tab has next to nothing to look at while developing.

## What Changes

- `db:seed` adds tasks whose history has entries of most sorts, over several days, from two agents and the human.

## Capabilities

### Modified Capabilities
- `dev-data`: "Sample task history".

## Non-goals

- Changing the tasks already seeded.

## External dependencies

None.

## Impact

- `scripts/{seed,seed-data}.ts`, `tests/app/seed.test.ts`.
