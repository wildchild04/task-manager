## ADDED Requirements

### Requirement: Document outline
Library pages, workspace pages and task descriptions SHALL show an outline of their headings in the style chosen in Settings ("Table of contents"), once hydrated. The outline SHALL list the document's heading blocks in page order with their level and text (an empty heading as "Untitled heading"), and SHALL follow edits to them while the editor is open. Every heading element SHALL carry the id `toc-<blockId>`, read-only and in the editor. A task's outline SHALL show only while its Description tab is open. A document without headings SHALL show no outline.

#### Scenario: Outline follows edits
- **WHEN** a heading is typed into a page in the editor
- **THEN** the outline lists it in its place without a reload

#### Scenario: Task description
- **WHEN** a task's description has headings and its Comments tab is opened
- **THEN** the outline is hidden, and shows again on the Description tab

### Requirement: Outline styles
The outline SHALL be shown in one of these styles:
- **Right rail**: an "On this page" list beside the document (Cloudscape AnchorNavigation), sticky below the top bar, indented by level, with the current section marked. On windows narrower than 1200px the minimap SHALL show instead.
- **Minimap**: a short line per heading at the right edge of the window, centred vertically, longer for higher levels, the current one in the link colour. Hovering it or moving focus into it SHALL show the list of headings, the current one marked.
- **Inline contents**: a collapsible "Contents" box above the document's body, expanded, listing the headings indented by level as links.
- **Sticky breadcrumb**: once the reader has scrolled into a section, a bar sticky below the top bar showing the current heading and the headings it sits under (the nearest earlier heading of each higher level) as a breadcrumb, with a "Jump to heading" button.
- **Off**: no outline.
The current section SHALL be the last heading whose top is above the top bar's bottom edge, or the last heading once the window is scrolled to the end; before the first heading there is none.

#### Scenario: Current section in the rail
- **WHEN** the window is scrolled so that "Anchors and IDs" is the last heading above the top bar
- **THEN** the right rail marks "Anchors and IDs"

#### Scenario: Breadcrumb path
- **WHEN** the current section is level 3 "Anchors and IDs" under level 2 "Data model" under level 1 "Design"
- **THEN** the sticky breadcrumb shows "Design", "Data model", "Anchors and IDs"

#### Scenario: Narrow window
- **WHEN** the style is Right rail and the window is 1000px wide
- **THEN** the minimap shows and the rail does not

#### Scenario: Off
- **WHEN** the style is Off
- **THEN** the page shows no rail, minimap, contents box or breadcrumb

### Requirement: Going to a heading
Choosing an outline entry (a rail link, a minimap list item, a contents link or a breadcrumb item) SHALL scroll the window so its heading sits just below the top bar, briefly highlight the heading, and, when the editor is open, put the caret at the end of the heading's text. It SHALL NOT change the URL.

#### Scenario: Choosing from the rail
- **WHEN** "Stable IDs" is chosen in the right rail
- **THEN** the "Stable IDs" heading is at the top of the window below the top bar, the caret is at its end, and the URL is unchanged

### Requirement: Jump to heading
Whatever the style (Off included), pressing Mod+Shift+O (Cmd on macOS, Ctrl elsewhere), or the header's "Jump to heading" icon button, SHALL open a "Jump to heading" dialog with a text field that has focus, listing the document's headings in page order with their level (H1 to H6) and filtering them as the user types. Choosing one SHALL close the dialog and go to the heading. The shortcut SHALL work only while an outline could show (on a page, or a task's Description tab). With no headings the header button SHALL be disabled.

#### Scenario: Filtering
- **WHEN** Mod+Shift+O is pressed and "wi" is typed on a page with "Wide windows" and "Narrow windows"
- **THEN** the dialog lists only those two headings, and choosing "Narrow windows" closes it and goes to that heading
