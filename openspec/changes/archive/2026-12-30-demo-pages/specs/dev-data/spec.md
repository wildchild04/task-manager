## ADDED Requirements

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
