## ADDED Requirements

### Requirement: Suggestions sample page
`npm run db:seed` SHALL create a workspace page "Suggestions", long enough to scroll, with headings of levels 1 to 3 and five pending suggestions (inserts, a replace and a delete, from two agents) under different ones. It SHALL be created only when it doesn't exist, whatever other sample data does.

#### Scenario: Seeding twice
- **WHEN** `npm run db:seed` is run twice on an empty database
- **THEN** there is one "Suggestions" page, with five pending suggestions
