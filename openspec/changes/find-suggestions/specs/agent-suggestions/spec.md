## ADDED Requirements

### Requirement: Finding suggestions on a page
Where a page's or task description's content is edited and has pending suggestions, the bar saying how many SHALL stay in view below the top bar while the page scrolls, and have **Previous suggestion** and **Next suggestion** buttons. Cmd+Alt+[ and Cmd+Alt+] (Ctrl elsewhere) SHALL do the same, except while a dialog is open. Next SHALL go to the first suggestion below where going to one leaves it, Previous to the last one above, each wrapping around; if the page hasn't scrolled since the last one gone to, they SHALL go on from that one.

Going to a suggestion SHALL open any closed toggle around it, scroll the block it would replace or delete (or else the suggestion) to just below the bar, as far as the page's end allows, outline both for a moment and tell screen readers which one it is. It SHALL NOT change the URL.

Each block a suggestion would replace or delete, or else the suggestion itself, SHALL have a badge with the agent's initial and a pencil (✎), named "Go to suggestion, <agent>: <action>", which goes to it. It SHALL sit in the margin when a workspace page or document leaves room for it and no table of contents is there, and on the block's top right corner otherwise, always inside the window. Going to a heading SHALL also leave it below the bar.

#### Scenario: Next and previous
- **WHEN** Next is chosen at the top of a page with suggestions under "Goals", "Model" and "Risks", then Next, then Previous twice
- **THEN** the page shows the one under "Goals", then "Model", then "Goals", then "Risks"

#### Scenario: Inside a closed toggle
- **WHEN** Next is chosen on a page whose only suggestion is inside a closed toggle
- **THEN** the toggle opens and the suggestion shows

#### Scenario: A badge
- **WHEN** a page has a replace from "builder"
- **THEN** the block it would replace has a badge "B ✎", gone once the suggestion is approved or rejected
