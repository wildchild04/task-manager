## Why

Home took about 1.2 s, the shell (on every navigation) about 190 ms and the top-bar search about 190 ms on a copy of production data (25k blocks). Nearly all of it was the query behind `loadTree`: SQLite planned its final join as a scan of every block probing the recursive result, so each tree load read the whole table (about 2.6 ms, even for a 15-block page), and home loads about 400 trees.

## What Changes

- The tree-rows query joins the recursive result to `blocks` in that order (`sub CROSS JOIN blocks`), so each row is looked up by primary key. Measured on the same copy: home 57 ms, shell 18.5 ms, search 14 ms, the largest task view 29 ms (was 143 ms).
- A unit test checks the query plan: no scan of `blocks`, a primary-key search instead.
- The loader profiler from the exploration is kept in `perf/profile-loaders.mts`, with how to run it and the results in `perf/README.md`.

## Capabilities

### Modified Capabilities
- `block-repository`: "Tree loads read only the tree's rows" is added.

## Non-goals

- New repository queries for the page structure (nested page titles without content) or for every page's last edit in one query. They would save at most about 40 ms more on home; left for later.
- The `mentioning` full scan behind backlinks (about 20 ms per page or task view), now the heaviest statement.
- Runtime performance logging or metrics.

## Cloudscape gaps

- None: no UI change.

## Impact

- `src/infra/sqlite/sqlite-block.repository.ts` (`TREE_ROWS_SQL`), `tests/sqlite-block.repository.test.ts`.
- `perf/profile-loaders.mts`, `perf/README.md` (new; not in the build or the tests).
