## 1. Fix

- [x] 1.1 `TableFrame` renders the table's controls after its `.block-table-scroll` frame, not inside it

## 2. Tests

- [x] 2.1 e2e: a task description's table that fits has no vertical or sideways overflow in its frame
- [x] 2.2 e2e: a wide table scrolls sideways while its controls stay in place

## 3. Verify

- [x] 3.1 Typecheck, vitest, build, full Playwright (Chromium + Firefox)
