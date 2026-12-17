## ADDED Requirements

### Requirement: Finding suggestions on a page
On pages and task descriptions, once hydrated, each pending suggestion SHALL have a **margin badge**: a small button showing the author's initial and a yellow pencil (✎), named "Go to suggestion, <author>: <action>", level with the block the suggestion would replace or delete when there is one, else with the suggestion's region. The badge SHALL sit in the gap right of the document when that gap is at least 36px wide, and otherwise on the block's top-right corner, inside the document's width. Choosing a badge SHALL go to its suggestion. Badges SHALL follow edits, approvals, rejections and resizing.

The "N suggestions to review" bar SHALL have **Previous suggestion** and **Next suggestion** buttons, and Mod+Alt+[ and Mod+Alt+] (Cmd on macOS, Ctrl elsewhere) SHALL do the same while the document shows. Next SHALL go to the first suggestion below where going to one lands it, Previous to the last one above it, each wrapping around at the end of the page. While the page scrolls, the bar SHALL stick below the top bar, except in the sticky breadcrumb outline style, which carries the same buttons.

Going to a suggestion SHALL scroll it (its target first) to just below the top bar and the stuck suggestions bar, and briefly flash it and its target yellow. It SHALL NOT change the URL.

#### Scenario: Badges beside suggestions
- **WHEN** a page with a replace from "builder" and an insert from "critic" is opened in a wide window
- **THEN** a badge "B✎" sits right of the replaced block and a badge "C✎" right of the inserted region, both outside the document

#### Scenario: No margin
- **WHEN** the document fills its column (a 1240px window with the right rail)
- **THEN** each badge sits on its block's top-right corner, within the document's width

#### Scenario: Next and previous
- **WHEN** Next suggestion is chosen at the top of a page with suggestions under "Goals" and "Data model", then Next again, then Previous
- **THEN** the window shows the "Goals" suggestion's target, then the "Data model" suggestion, then the "Goals" target again, each below the top bar and flashing

#### Scenario: Going to one from its badge
- **WHEN** the badge of a delete under "Risks" is chosen
- **THEN** the block it would delete is just below the top bar
