# agent-suggestions Specification

## Purpose
TBD - created by archiving change agent-suggestions. Update Purpose after archive.
## Requirements
### Requirement: Suggestions
A suggestion SHALL be an agent's proposed change to the own content of one page (a workspace page, a library document, or a task's description), stored as a `suggestion` block at the place it applies, with the proposed blocks as its children. Its action SHALL be one of:
- **insert**: new blocks after a given block (in the same parent), as the last children of a given block, or at the end of the page;
- **replace**: new blocks in place of one target block; the suggestion is placed right after the target;
- **delete**: removing one target block and its children; the suggestion is placed right after the target and has no children.

Insert and replace SHALL have at least one proposed block. Positions and targets SHALL be in the page's own content: not inside a sub-page's content, not inside a suggestion, and not a sub-page or a suggestion themselves. A whole table MAY be a position or target, but its rows and cells SHALL NOT be, and nothing SHALL be inserted inside a table. Proposed blocks SHALL NOT include pages, comments or suggestions. A suggestion that breaks these rules SHALL be refused and nothing SHALL be created.

#### Scenario: Insert after a block
- **WHEN** agent "planner" suggests inserting two bullets after the bullet "Deleting blocks with Backspace" in the exploration "Block editor v1"
- **THEN** a pending suggestion by "planner" follows that bullet in the description, holding the two bullets, and the description's own bullets are unchanged

#### Scenario: Target inside a sub-page
- **WHEN** an agent suggests replacing a block that belongs to a sub-page's content, through the parent page
- **THEN** it is refused and nothing is created

#### Scenario: A cell can't be targeted
- **WHEN** an agent suggests replacing one cell of a table
- **THEN** it is refused, and it can instead suggest replacing the whole table

### Requirement: Suggestion record and status
Every suggestion SHALL have a record with its author (the agent's name), action, target (for replace and delete), an optional note, when it was made, and its status: `pending`, `approved`, `rejected` or `withdrawn`, with when it was resolved. The record SHALL remain after the suggestion leaves the page. A pending replace or delete SHALL additionally be reported as `outdated` when its target no longer exists, or when the target's type, props or content (for delete, its whole subtree) differ from when the suggestion was made.

#### Scenario: Target edited after the suggestion
- **WHEN** an agent suggests replacing the paragraph "Ship on Monday", and the human then changes it to "Ship on Tuesday"
- **THEN** the suggestion's status is `outdated`

#### Scenario: Record after rejection
- **WHEN** a suggestion is rejected
- **THEN** it is no longer on the page, and its record has status `rejected` with when it was resolved

### Requirement: Approving a suggestion
Approving a pending suggestion that isn't outdated SHALL apply it in one step: for insert, the proposed blocks take the suggestion's place; for replace, the proposed blocks take the target's place, the target is removed, and the target's children move under the first proposed block; for delete, the target and its children are removed. The suggestion block SHALL be removed and its record set to `approved`. Approving an outdated suggestion SHALL be refused, changing nothing. Only humans SHALL approve.

#### Scenario: Approve an insert
- **WHEN** the human approves a suggestion inserting the bullet "Tables" after the bullet "Code blocks"
- **THEN** "Tables" is an ordinary bullet right after "Code blocks", no suggestion remains, and the record is `approved`

#### Scenario: Approve a replace
- **WHEN** the human approves a suggestion replacing the toggle "Notes" (which has two children) with the heading "Notes"
- **THEN** the heading stands where the toggle was, with the toggle's two children nested under it

#### Scenario: Outdated can't be approved
- **WHEN** the human tries to approve an outdated suggestion
- **THEN** it is refused with a message that the block changed since it was suggested, and the page is unchanged

### Requirement: Rejecting a suggestion
Rejecting a pending or outdated suggestion SHALL remove the suggestion block and its proposed blocks, leave the rest of the page unchanged, and set its record to `rejected`. Only humans SHALL reject.

#### Scenario: Reject a delete
- **WHEN** the human rejects a suggestion to delete the paragraph "Legacy notes"
- **THEN** "Legacy notes" is still there and no suggestion remains

### Requirement: Withdrawing a suggestion
The agent that made a pending or outdated suggestion SHALL be able to withdraw it: the suggestion block and its proposed blocks are removed, the rest of the page is unchanged, and its record is set to `withdrawn`. Withdrawing another agent's suggestion, or one that is already resolved, SHALL be refused. Withdrawing SHALL offer no undo.

#### Scenario: Withdraw own suggestion
- **WHEN** "builder" withdraws its pending insert suggestion
- **THEN** the suggestion is no longer on the page and its record is `withdrawn`

#### Scenario: Another agent's suggestion
- **WHEN** "reviewer" tries to withdraw a suggestion made by "builder"
- **THEN** it is refused and the suggestion stays pending

### Requirement: Undoing an approval or rejection
After approving or rejecting a suggestion, the page SHALL offer **Undo** until the next edit to that page. Undo SHALL restore the page as it was before, with the suggestion pending again. The confirmation offering Undo SHALL be spaced from what is above and below it, such as a task's header.

#### Scenario: Undo an approval
- **WHEN** the human approves a replace and then chooses Undo
- **THEN** the original block is back, the suggestion is pending again in its place, and its record is `pending`

#### Scenario: Confirmation under a task's header
- **WHEN** the human approves a suggestion on a task
- **THEN** "Suggestion approved" shows with at least 8px between it and what is above and below it

### Requirement: Approve all and reject all
A page with more than one pending suggestion SHALL offer **Approve all** and **Reject all**, applying to that page's pending suggestions in document order as one step. Approve all SHALL skip outdated suggestions and suggestions with changes requested (see suggestion-feedback), and report how many were approved and how many of each were skipped. Reject all SHALL reject suggestions with changes requested too.

#### Scenario: Approve all with one outdated
- **WHEN** a page has three pending suggestions, one of them outdated, and Approve all is chosen
- **THEN** two are approved, the outdated one stays pending, and the page reports "2 approved, 1 outdated"

#### Scenario: Approve all with changes requested
- **WHEN** a page has three pending suggestions, the human requested changes on one, and Approve all is chosen
- **THEN** two are approved, the one with changes requested stays as it was, and the page reports "2 approved, 1 waiting for changes"

### Requirement: Reviewing suggestions on a page
On every page and task description that shows content, a suggestion SHALL be shown in place as one enclosed, highlighted (yellow) region showing its author, its action ("Suggests adding", "Suggests replacing", "Suggests deleting"), its note, "Outdated" when it is, and **Approve** (not shown when outdated) and **Reject**. Inside the region, the proposed blocks SHALL be shown as an addition (labelled "Proposed", tinted green) and, for a replace or delete, a struck-through copy of the target's current content as a deletion (labelled "Removed", tinted red), so old and new are told apart by label as well as colour. For a replace whose target is not a table and has nested blocks, the proposed section SHALL say how many direct nested blocks are retained and whether they go under the first proposed block or after the proposed blocks when the first cannot hold them. In the editor, the target itself SHALL be marked in place the same way as the region's "Removed" part (red tint and red bar), so what would go is recognisable at both places; the copy inside the region SHALL NOT be marked again. Line breaks in the target's text SHALL show in both places. The page SHALL show how many suggestions are pending.

#### Scenario: A replace on the page
- **WHEN** a page with a pending replace suggestion from "builder" is opened
- **THEN** the target paragraph is marked red in place, and a yellow region after it shows "builder", "Suggests replacing", the old text struck through under "Removed" in red, the new blocks under "Proposed" in green, and Approve and Reject

#### Scenario: Approve from the page
- **WHEN** Approve is chosen on an insert suggestion
- **THEN** the region is replaced by the proposed blocks as ordinary content, and Undo is offered

#### Scenario: Retained nested blocks
- **WHEN** a replacement targets a bullet with two nested bullets
- **THEN** the proposed section says those two blocks stay under the first proposed block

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
