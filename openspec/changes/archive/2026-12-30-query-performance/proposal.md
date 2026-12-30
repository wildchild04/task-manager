## Why

SQLite planned the final join of the tree-rows query as a scan of every block, so opening even a small page read the whole table. Home and search load many trees.

Ported from `openspec/cloudscape-import/2026-12-14-query-performance`.

## What Changes

- The query joins with `sub CROSS JOIN blocks`, which fixes the order, so each row is looked up by primary key. On 26,000 synthetic blocks, 400 loads of a 25-block page went from 306 ms to 10 ms.
- A unit test checks the query plan.

## Capabilities

### Modified Capabilities
- `block-repository`: "Tree loads read only the tree's rows" is added.

## Non-goals

- The scan behind backlinks (`mentioning`).
- The loader profiler (`perf/`): its code wasn't part of the import.

## External dependencies

None.

## Impact

- `src/infra/sqlite/sqlite-block.repository.ts`, `tests/sqlite-block.repository.test.ts`.
