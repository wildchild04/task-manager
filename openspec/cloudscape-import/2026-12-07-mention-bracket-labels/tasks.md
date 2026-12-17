## 1. Parse and write bracketed labels

- [x] 1.1 Mention inline pattern accepts one level of `[...]` brackets and `\[`/`\]` escapes in the label
- [x] 1.2 Resolve `\[`/`\]`/`\\` escapes in the stored label on read
- [x] 1.3 Write a mention back literally when the label round-trips (balanced brackets, no `\` or `](`); otherwise escape its brackets and backslashes

## 2. Warn on an unparseable mention

- [x] 2.1 `lineWarnings` flags a `@[…](task:id)`/`@[…](page:id)` the writer meant as a mention but whose label can't be parsed; valid mentions stay quiet

## 3. Guide

- [x] 3.1 `get_markdown_guide` mention entry documents the bracket/escape rule; unsupported list names the unparseable-mention case

## 4. Verify

- [x] 4.1 `tests/markdown.test.ts`: bracketed prefix resolves and round-trips, escaped brackets, unbalanced-label write escapes, warning fires for a nested label and not for a valid one
- [x] 4.2 Typecheck, full vitest (SIGSEGV on native-sqlite files is a pre-existing machine issue, reproduced on main), build
