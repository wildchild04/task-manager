# page-outline Specification

## Purpose
The table of contents of pages and task descriptions, going to a heading, and which sections have suggestions to review.
## Requirements
### Requirement: Table of contents
Workspace pages, library documents and task descriptions with at least two headings SHALL show a table of contents: their headings in reading order, indented by level, an empty one as "Untitled heading", leaving out those hidden in a closed toggle or only proposed by a suggestion. It SHALL follow edits. On windows at least 1440px wide it SHALL be an "On this page" list beside the text, which stays in view while the page scrolls and marks the current section; on others a "Contents" box above the text, folded at first. A task's SHALL show only on its Description tab. The server-rendered page SHALL show the same, as links to the headings, so that nothing moves when the editor takes over.

The current section SHALL be the last heading at or above the place where going to a heading leaves it, or the last heading once the page is scrolled to its end; before the first heading there is none.

#### Scenario: Wide window
- **WHEN** a page with five headings is opened in a 1440px window
- **THEN** "On this page" lists them beside the text, and "Contents" doesn't show

#### Scenario: Narrower window
- **WHEN** the same page is opened in a 1280px window
- **THEN** a folded "Contents" box shows above the text, and lists the headings when opened

#### Scenario: Following edits
- **WHEN** a heading's text is changed in the editor
- **THEN** the table of contents shows the new text without a reload

#### Scenario: Another tab of a task
- **WHEN** a task's History tab is opened
- **THEN** the table of contents is hidden, and shows again on the Description tab

### Requirement: Going to a heading
Choosing an entry SHALL scroll the page so the heading is just below the top bar, mark it for a moment and, except on touch screens, put the caret at its end. It SHALL NOT change the URL.

#### Scenario: Choosing an entry
- **WHEN** "Stable IDs" is chosen in "On this page"
- **THEN** that heading is just below the top bar and marked as the current section, the caret is at its end, and the URL is unchanged

### Requirement: Jump to heading
On a page or a task's Description tab with at least one heading, `Cmd+Shift+O` (`Ctrl+Shift+O` elsewhere) SHALL open a "Jump to heading" dialog, unless another dialog is open. It SHALL list the headings with their levels under a field that has the focus and filters them as the user types, ignoring case. The arrow keys SHALL move between the field and the headings; Enter in the field SHALL choose the first. Choosing one SHALL close the dialog and go to the heading.

#### Scenario: Filtering
- **WHEN** the shortcut is pressed and "wi" is typed on a page with "Wide windows" and "Narrow windows"
- **THEN** only those two are listed, and choosing "Narrow windows" closes the dialog and goes to it

### Requirement: Suggestions in the table of contents
A heading whose section has pending suggestions SHALL show their number with a pencil ("✎ 2") in the table of contents, beside the text and in the "Contents" box, before and after the editor takes over. A suggestion SHALL count for the last listed heading before it; one before the first heading counts for none. Counts SHALL follow edits and decisions. "Jump to heading" SHALL show the same as "✎ 2 suggestions" and, when there are any, offer "Only sections with suggestions", off at first.

#### Scenario: Counts
- **WHEN** a page has one suggestion each under "Goals", "Model" and "Risks", and none under "Naming"
- **THEN** the table of contents shows "✎ 1" for those three only, and no longer for "Model" once its suggestion is approved

#### Scenario: Only sections with suggestions
- **WHEN** "Only sections with suggestions" is turned on in "Jump to heading" on that page
- **THEN** it lists "Goals", "Model" and "Risks"
