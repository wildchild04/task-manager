# dev-data Specification

## Purpose
TBD - created by archiving change app-scaffold. Update Purpose after archive.
## Requirements
### Requirement: Seed sample data
`npm run db:seed` SHALL create sample data in the local database through the domain services:
- workspace pages: a "Welcome" page, and a "Block showcase" page containing every block type, nested content, rich-text marks, a sub-page, and references (to a page, to a block, missing, and circular)
- a sample project with: home page content; nested knowledge library documents; open and tombstoned explorations; an exploration promoted to work; work in each state, including returned work; an update iterating on done work; chores that are scheduled and recurring, overdue, marked urgent, and unscheduled; and a comment on a work task

Seeding SHALL be idempotent per part: the workspace pages and the sample project are each created only if they don't exist yet, so running it again SHALL NOT duplicate anything, and running it on a database seeded before the sample project existed SHALL add only the project.

#### Scenario: Seed an empty database
- **WHEN** `npm run db:seed` is run on an empty database
- **THEN** the workspace has the sample pages and the sample project, the showcase contains every block type, and the project has tasks of every kind

#### Scenario: Seed twice
- **WHEN** `npm run db:seed` is run a second time
- **THEN** there is still exactly one copy of each sample page and of the sample project

#### Scenario: Seed an older database
- **WHEN** `npm run db:seed` is run on a database that already has the sample pages but no sample project
- **THEN** the sample project is added and the pages are unchanged

### Requirement: Reset local data
`npm run db:reset` SHALL delete the local database file and its WAL files, so the next start creates a fresh, migrated database.

#### Scenario: Reset
- **WHEN** `npm run db:reset` is run and then `npm run dev`
- **THEN** the workspace has no pages

### Requirement: Suggestions sample page
`npm run db:seed` SHALL create a workspace page "Suggestions", long enough to scroll, with headings of levels 1 to 3 and five pending suggestions (inserts, a replace and a delete, from two agents) under different ones. It SHALL be created only when it doesn't exist, whatever other sample data does.

#### Scenario: Seeding twice
- **WHEN** `npm run db:seed` is run twice on an empty database
- **THEN** there is one "Suggestions" page, with five pending suggestions

### Requirement: Sample task history
`npm run db:seed` SHALL add to the sample project tasks with a history spread over the last four days, by two agents and the human: work an agent holds, with more entries than agents get at once (renamed, edited, tagged, referenced, returned, commented on, and a suggestion revised and approved); a recurring chore completed into its next occurrence; and an exploration promoted to work. They SHALL be created only when none of them exists, whatever other sample data does.

#### Scenario: Seeding a database from before
- **WHEN** `npm run db:seed` is run on a database that has the other sample data
- **THEN** only the tasks with a history are added, and running it again adds nothing

### Requirement: Feature demo pages
`npm run db:seed` SHALL add, each only when missing:
- a workspace page "Code, diffs and diagrams": code in several languages, a diff, and Mermaid diagrams, one of which can't be drawn
- a workspace page "Tables, callouts and images": a table wider than the page, callouts, and an uploaded image larger than most windows
- a workspace page "Mentions and tags": mentions with and without labels, and tags
- a template for work and one for pages
- a second project "Garden", with tasks to move to the sample project

The command SHALL list the parts it added.

#### Scenario: Seeding a database from before
- **WHEN** `npm run db:seed` is run on a database that has the other sample data
- **THEN** only these parts are added and listed, and running it again adds nothing
