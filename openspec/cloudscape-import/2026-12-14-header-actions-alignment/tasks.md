## 1. Implementation

- [x] 1.1 Render a separator between the save icon and the reader button in the editor's status content, only when the reader button shows
- [x] 1.2 Add the `editor-actions` slot class (centred inline flex row, 8 px gap) and the `header-action-separator` style to `app/app.css`
- [x] 1.3 Use the `editor-actions` class on every status slot (page, task, project home, template, comment editor)
- [x] 1.4 Move the project home's status slot to the start of its header actions

## 2. Verification

- [x] 2.1 E2E: on a workspace page and a task, the header's save icon, reader button and delete button share a vertical centre, a separator sits between the save icon and the reader button, and the gaps either side of the separator and between the reader and delete buttons are equal
- [x] 2.2 Typecheck, relevant vitest files, build, Playwright (Chromium and Firefox)
