## ADDED Requirements

### Requirement: Sample task history
`npm run db:seed` SHALL add to the sample project tasks with a history spread over the last four days, by two agents and the human: work an agent holds, with more entries than agents get at once (renamed, edited, tagged, referenced, returned, commented on, and a suggestion revised and approved); a recurring chore completed into its next occurrence; and an exploration promoted to work. They SHALL be created only when none of them exists, whatever other sample data does.

#### Scenario: Seeding a database from before
- **WHEN** `npm run db:seed` is run on a database that has the other sample data
- **THEN** only the tasks with a history are added, and running it again adds nothing
