## ADDED Requirements

### Requirement: Table of contents sample page
`npm run db:seed` SHALL create a workspace page "Table of contents" for trying the outline styles: headings of levels 1 to 4 nested in several sections, a very long heading, and paragraphs under each heading so the page scrolls. It SHALL be created only when it doesn't exist, independently of the other sample data.

#### Scenario: Seeding adds the page once
- **WHEN** `npm run db:seed` is run twice on an empty database
- **THEN** there is exactly one "Table of contents" page, and its headings include levels 1, 2, 3 and 4
