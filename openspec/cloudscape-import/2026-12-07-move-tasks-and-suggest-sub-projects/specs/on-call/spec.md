## MODIFIED Requirements

### Requirement: Moving a ticket between root causes
A ticket SHALL be movable within its shift: from the shift into one of its root causes, from one root cause to another, and out of a root cause back to the shift, as any task moves within its container (see the `project` capability). Moving SHALL keep everything the ticket holds (its description, comments, diagnostics, triage steps and history) and SHALL be recorded in its history. A move to a project outside the ticket's shift SHALL be refused, changing nothing. The ticket page SHALL show the ticket's root cause (linking to it, or "None") with a control that opens a dialog to choose another root cause, "None (directly in the shift)", or "New root cause…", which asks for a title and creates the root cause under the shift before moving the ticket into it; a new root cause without a title SHALL be refused on its field.

#### Scenario: Group a ticket under a new root cause
- **WHEN** the human opens ticket "Upload failure" of this week's shift, chooses "New root cause…" titled "Handler run" and confirms
- **THEN** root cause "Handler run" exists under the shift, the ticket is in it with its triage steps and diagnostics, the page links to "Handler run", and its history says it moved there

#### Scenario: Back to the shift
- **WHEN** a ticket in root cause "DNS" is moved to "None (directly in the shift)"
- **THEN** it is directly in the shift, and its history says it moved out of its root cause

#### Scenario: Another shift's root cause
- **WHEN** a ticket is moved to a root cause of next week's shift
- **THEN** the move is refused with "A task moves only within its container" and the ticket stays where it was
