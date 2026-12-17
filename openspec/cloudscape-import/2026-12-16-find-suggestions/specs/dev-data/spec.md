## ADDED Requirements

### Requirement: Suggestions sample page
`npm run db:seed` SHALL create a workspace page "Suggestions" for trying the ways to find suggestions: headings of levels 1 to 3 with paragraphs under each so the page scrolls, and five pending suggestions (inserts, replaces and a delete, from two agents) under different headings. It SHALL be created only when it doesn't exist, independently of the other sample data.

#### Scenario: Seeding adds the page once
- **WHEN** `npm run db:seed` is run twice on an empty database
- **THEN** there is exactly one "Suggestions" page, with five pending suggestions
