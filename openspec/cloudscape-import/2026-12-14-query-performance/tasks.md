## 1. Query

- [x] 1.1 Join the recursive result to `blocks` in that order in the tree-rows query (`TREE_ROWS_SQL`)
- [x] 1.2 Unit test: the query plan has no `SCAN blocks` and searches `blocks` by primary key; it fails with the old join

## 2. Profiler

- [x] 2.1 Keep the loader profiler as `perf/profile-loaders.mts`, with run steps and results in `perf/README.md`
- [x] 2.2 Before and after numbers on the same data copy

## 3. Verification

- [x] 3.1 Typecheck, full vitest, build, Playwright (Chromium and Firefox)
