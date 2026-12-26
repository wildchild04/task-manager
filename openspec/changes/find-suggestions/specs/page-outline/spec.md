## ADDED Requirements

### Requirement: Suggestions in the table of contents
A heading whose section has pending suggestions SHALL show their number with a pencil ("✎ 2") in the table of contents, beside the text and in the "Contents" box, before and after the editor takes over. A suggestion SHALL count for the last listed heading before it; one before the first heading counts for none. Counts SHALL follow edits and decisions. "Jump to heading" SHALL show the same as "✎ 2 suggestions" and, when there are any, offer "Only sections with suggestions", off at first.

#### Scenario: Counts
- **WHEN** a page has one suggestion each under "Goals", "Model" and "Risks", and none under "Naming"
- **THEN** the table of contents shows "✎ 1" for those three only, and no longer for "Model" once its suggestion is approved

#### Scenario: Only sections with suggestions
- **WHEN** "Only sections with suggestions" is turned on in "Jump to heading" on that page
- **THEN** it lists "Goals", "Model" and "Risks"
