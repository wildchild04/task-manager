## ADDED Requirements

### Requirement: Tree loads read only the tree's rows
The SQLite implementation of `loadTree` SHALL read a tree's rows by key: it SHALL find the descendants through the parent index and look each one up by primary key, and SHALL NOT scan every block, so a tree load's cost follows the tree's size, not the workspace's.

#### Scenario: No full scan
- **WHEN** the query plan of the tree-rows query is inspected on a migrated database
- **THEN** it has no scan of `blocks`, and it searches `blocks` by primary key
