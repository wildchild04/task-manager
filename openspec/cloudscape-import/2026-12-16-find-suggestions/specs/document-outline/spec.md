## ADDED Requirements

### Requirement: Suggestions in the outline
The outline SHALL show where pending suggestions are. Each suggestion SHALL belong to the section of the nearest heading before it (one before the first heading belongs to none). In each style:
- **Right rail**: a section with suggestions SHALL show "✎ <n>" after its heading, in yellow.
- **Minimap**: its line SHALL be yellow, and its list entry SHALL show a "✎ <n>" count.
- **Inline contents**: its entry SHALL show a "✎ <n>" count.
- **Sticky breadcrumb**: while the page has suggestions, the bar SHALL show "✎ <n> here · <total> on the page" (n for the current section) with Previous suggestion and Next suggestion buttons.
The counts SHALL be named "<n> suggestion(s)" for assistive technology and follow edits, approvals and rejections. The Jump to heading dialog SHALL tag each heading that has suggestions with "✎ <n> suggestion(s)" and, while the page has suggestions, offer an "Only sections with suggestions" toggle (off when the dialog opens) that lists only those headings. Wherever the pencil shows, it SHALL be yellow.

#### Scenario: Rail counts
- **WHEN** a page has one suggestion each under "Goals", "Data model" and "Risks", and the style is Right rail
- **THEN** those three rail entries show "✎ 1" in yellow and the others show no count

#### Scenario: Jump to sections with suggestions
- **WHEN** the Jump to heading dialog is opened on that page and "Only sections with suggestions" is turned on
- **THEN** it lists only "Goals", "Data model" and "Risks", each tagged "✎ 1 suggestion"

#### Scenario: Breadcrumb
- **WHEN** the style is Sticky breadcrumb and the reader has scrolled into "Goals"
- **THEN** the bar shows "✎ 1 here · 3 on the page"
