## ADDED Requirements

### Requirement: Read as text
Every block SHALL have a `readAs` field: plain text of at most 500 characters, or `null` when unset. It is the block's own, not a prop of its type: `insert` SHALL take an optional `readAs` (omitted means `null`), and `update` SHALL take an optional `readAs` that replaces it (`null` clears it; omitted leaves it unchanged). An empty or all-whitespace value SHALL be stored as `null`, and a longer value or a `readAs` on a `suggestion` SHALL be rejected. Changing a block's type SHALL keep its `readAs`. Moving a block SHALL keep it, deleting a block SHALL delete it, and copying a page's content (templates, promotions, chore occurrences) SHALL copy it. It SHALL be persisted by both block repositories and loaded with the block. An image's `alt` and its `readAs` are independent: neither SHALL be set from the other.

#### Scenario: Set and clear
- **WHEN** an image is updated with `readAs: "Request flow diagram"`, then with `readAs: null`
- **THEN** the image's `readAs` is "Request flow diagram" after the first update and `null` after the second, and its `alt` is unchanged by both

#### Scenario: Too long
- **WHEN** a code block is updated with a `readAs` of 501 characters
- **THEN** the operation is rejected and nothing changes

#### Scenario: Kept across a turn-into and a copy
- **WHEN** a paragraph with `readAs: "x"` is turned into a quote, and a template whose body holds it is applied to a new task
- **THEN** the quote and its copy in the new task both have `readAs: "x"`

#### Scenario: Survives a reload
- **WHEN** a table's `readAs` is set in the SQLite repository and the tree is loaded again
- **THEN** the table's `readAs` is the value set
