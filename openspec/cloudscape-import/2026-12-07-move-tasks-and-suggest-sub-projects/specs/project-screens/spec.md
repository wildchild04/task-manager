## ADDED Requirements

### Requirement: Sub-project suggestions on the project home
A container's home that isn't an On-call shift SHALL show, above its tabs, each pending sub-project suggestion (see the `project` capability) as a highlighted region with its agent, "Suggests a new sub-project" (named as the mode names sub-projects), the sub-project's title and summary, its tasks (each linking to it, with where it is now; none listed when it has none), its note, and **Approve** (not when outdated) and **Reject**. After approving, the page SHALL say how many tasks were moved into which sub-project (or that the sub-project was created, when it lists none) and offer **Undo**; rejecting SHALL also offer Undo. A shift's home keeps its root cause suggestions (see on-call).

#### Scenario: Approve from the container's home
- **WHEN** "kiro" suggests sub-project "Parent ASIN wizard" of "LEAP" with two tasks, and the human opens LEAP's home and approves it
- **THEN** the page says "Moved 2 tasks into "Parent ASIN wizard"", the Sub-projects tab lists "Parent ASIN wizard", and the suggestion is gone

#### Scenario: Undo
- **WHEN** the human chooses Undo after approving it
- **THEN** both tasks are back directly in LEAP, "Parent ASIN wizard" is deleted, and the suggestion is pending again

## MODIFIED Requirements

### Requirement: Suggestions waiting for review
The home dashboard SHALL show a "Waiting for review" section listing each page, task and project (for its description, for a shift its root cause suggestions, and for another container its sub-project suggestions) with pending suggestions: its title and place, linking to it, the number of pending suggestions, and the agents that made them, the place with the oldest pending suggestion first. The section SHALL NOT be shown when no suggestion is pending.

#### Scenario: Two places waiting
- **WHEN** "builder" has two pending suggestions on the exploration "Block editor v1" and "planner" one on the page "Roadmap", made later
- **THEN** the home dashboard lists "Block editor v1" (2, builder) first and "Roadmap" (1, planner) second, each linking to it

#### Scenario: Nothing pending
- **WHEN** every suggestion has been approved or rejected
- **THEN** the home dashboard shows no "Waiting for review" section

#### Scenario: A project waiting
- **WHEN** "planner" has one pending suggestion on project "Garden"'s description
- **THEN** "Waiting for review" lists "Garden" (1, planner), linking to the project's home
