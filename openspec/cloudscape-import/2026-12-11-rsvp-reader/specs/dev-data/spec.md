## ADDED Requirements

### Requirement: RSVP reading sample page
`npm run db:seed` SHALL create a workspace page "RSVP reading" for trying the reader: headings for its sections, sentences ending in `.`, `!`, `?`, `,`, `;`, `:` and a dash, words of more than 8 and more than 12 letters, bulleted and numbered lists, a todo, a quote, a callout, a closed toggle with children, a divider, a mention, a sub-page, an image, code blocks and tables with and without Read as text, a reference with Read as text and a pending suggestion. It SHALL be created only when it doesn't exist, independently of the other sample data, so seeding a database seeded before it existed SHALL add only this page.

#### Scenario: Seed adds the page to an older database
- **WHEN** `npm run db:seed` is run on a database that has the other sample data but no "RSVP reading" page
- **THEN** the page is added and nothing else is duplicated

#### Scenario: Seed twice
- **WHEN** `npm run db:seed` is run twice
- **THEN** there is exactly one "RSVP reading" page
