# app-shell Specification

## Purpose
TBD - created by archiving change app-scaffold. Update Purpose after archive.
## Requirements
### Requirement: Development server
`npm run dev` SHALL start the app with server-side rendering and hot reload, using the local SQLite database (migrated on start). `npm run build` followed by `npm start` SHALL serve the same app in production mode.

#### Scenario: Start the dev server
- **WHEN** `npm run dev` is run on a fresh checkout after `npm install`
- **THEN** the app is served locally, the database file is created and migrated, and the home page renders without errors

### Requirement: Server boundary
Domain services SHALL be created once per server process from `src/composition.ts` in a server-only module, and only route loaders and actions SHALL call them. Components SHALL receive data through loaders and SHALL NOT import domain services, repositories or `better-sqlite3`.

#### Scenario: Services are not bundled for the browser
- **WHEN** the app is built
- **THEN** the client bundle contains no `better-sqlite3` or repository code

#### Scenario: One database connection in development
- **WHEN** a route module is hot-reloaded in development
- **THEN** the existing services and database connection are reused rather than opening a new connection

### Requirement: Design system and theme
The app SHALL render inside the design system's provider. The theme mode (light or dark) SHALL be kept in a cookie and read by the root loader, so the server renders the chosen mode and there is no flash of the other mode. A theme toggle in the shell SHALL switch the mode.

#### Scenario: Mode survives reload
- **WHEN** dark mode is selected and the page is reloaded
- **THEN** the server-rendered page is already in dark mode

### Requirement: App shell and navigation
Every page SHALL render inside an app shell. Its navigation SHALL start with a "Home" item linking to the home route (marked when it is open), and SHALL list the projects, oldest first, each linking to `/projects/:projectId`, under a "Projects" heading that links to the home route and offers creating a project (which then opens it). While a project (or one of its tasks or documents) is open, the navigation SHALL also list that project's sections: Home, Explorations, Updates, Work, Chores and Knowledge library, with the current one marked, followed by the project's knowledge library as a tree of documents linking to `/pages/:pageId`, with the open document marked and its ancestors expanded. The workspace's pages SHALL be listed in a separate "Pages" group, always shown (saying when there are none) and offering creating a top-level page (titled, added after the others, then opened), as a tree: the top-level pages in order, each with the pages nested in it at any depth, each linking to `/pages/:pageId`, with the open page marked and its ancestors expanded. The home route `/` SHALL list the projects (see the project-screens capability), or an empty state explaining how to create a project or seed sample data when there are none.

#### Scenario: Navigation lists projects
- **WHEN** projects "Taskhub" and "Garden" exist
- **THEN** the navigation shows both, in that order, as links

#### Scenario: Project sections
- **WHEN** a chores list of project "Taskhub" is open
- **THEN** the navigation shows Taskhub's sections with "Chores" marked as current

#### Scenario: Library tree in the navigation
- **WHEN** document "Auth design", nested in "Architecture" in project "Taskhub", is open
- **THEN** the navigation shows Taskhub's library tree with "Architecture" expanded and "Auth design" marked as current

#### Scenario: Navigation lists root pages
- **WHEN** the workspace has root pages "Welcome" and "Block showcase"
- **THEN** the navigation's "Pages" group shows both, in that order, as links

#### Scenario: Nested workspace page
- **WHEN** page "A sub-page", nested in workspace page "Block showcase", is open
- **THEN** the "Pages" group shows "Block showcase" expanded with "A sub-page" under it, marked as current

#### Scenario: Empty workspace
- **WHEN** there are no projects
- **THEN** the home route shows an empty state that offers creating a project and mentions `npm run db:seed`

#### Scenario: Create a page from the navigation
- **WHEN** "Meeting notes" is created from the "Pages" group while a project's work list is open
- **THEN** the browser is on the new page, and the "Pages" group lists it after the other top-level pages

#### Scenario: Create a project from the navigation
- **WHEN** "Garden" is created from the "Projects" heading while another project is open
- **THEN** the browser is on Garden's home, and the navigation lists it

### Requirement: Error and not-found pages
An unknown route or a page ID that does not exist SHALL render a not-found page inside the shell. An unexpected server error SHALL render an error page, with the error details shown only in development.

#### Scenario: Unknown page ID
- **WHEN** `/pages/does-not-exist` is opened
- **THEN** a not-found page is shown with status 404

### Requirement: Notification bell
The app shell's top bar SHALL show a bell button on every screen, with a badge counting the places that need the human (hidden at zero): projects, pages and tasks with pending suggestions (block or action suggestions, see action-suggestions), chores that are overdue or urgent, and work tasks returned by an agent and not yet started again. Its accessible name SHALL include the count. Opening it SHALL list those places, one row each: suggestions waiting (oldest first, with the number of suggestions and the agents that made them, or, when the place's only pending suggestion is an action, the action in words such as "Suggests deleting this page"), then overdue chores, urgent chores by due time, and returned work (with the agent that returned it); choosing a row SHALL open the project home, page or task. Action suggestions whose subject no longer exists SHALL NOT be counted. Suggestions with changes requested (see suggestion-feedback) wait on their agent and SHALL NOT be counted; once revised, they SHALL be counted again. With nothing to show, the list SHALL say "Nothing needs you". The count and list SHALL be the same as the home dashboard's for the same items, and SHALL be current after every navigation and every action taken in the app.

#### Scenario: Suggestions waiting
- **WHEN** "claude" has two pending suggestions on the exploration "Block editor v1"
- **THEN** the bell's badge shows 1, and its list has the row "Block editor v1" with "2 suggestions · claude", which opens the exploration

#### Scenario: One action suggestion
- **WHEN** "claude"'s only pending suggestion on the page "Scratch" is to delete it
- **THEN** the bell lists "Scratch" with "Suggests deleting this page · claude", which opens the page

#### Scenario: Action on a project
- **WHEN** an agent suggests renaming the project "Garden"
- **THEN** the bell lists "Garden", and choosing it opens the project home

#### Scenario: Several kinds
- **WHEN** a page has a pending suggestion, chore "Water plants" is overdue, and "builder" returned work "Fix oven"
- **THEN** the badge shows 3, and the list shows the page, then "Water plants" (Overdue), then "Fix oven" (Returned by builder)

#### Scenario: Count follows a decision
- **WHEN** the only pending suggestion is approved on its page
- **THEN** the bell has no badge and its list says "Nothing needs you"

#### Scenario: Work in progress isn't listed
- **WHEN** the only active work is in progress with an agent
- **THEN** the bell has no badge

#### Scenario: Waiting on the agent
- **WHEN** the human requests changes on the only pending suggestion
- **THEN** the bell has no badge, and when the agent revises it, the bell lists its place again

### Requirement: Account menu
While signed in, the shell's top bar SHALL show an account button naming the account's email, opening a menu with Settings (to `/settings`) and Sign out.

#### Scenario: Open settings
- **WHEN** the account button is opened and Settings chosen
- **THEN** the browser is on `/settings`

### Requirement: Global search
The top bar SHALL have a search box. As the user types, it SHALL list the workspace pages, library documents, tasks and project homes whose title contains the text (ignoring case), whose ID starts with it (a page's, task's or project's ID; from 4 characters, ignoring case), or that carry a tag starting with it (a task by its description page's tags and its kind, a project by its home page's). Each result SHALL show its title and where it lives, and a result found by ID SHALL show the matched ID, and one found only by tag the matched tag. ID matches SHALL come first (an exact ID before a prefix), then title matches, earliest match first, then tag matches (an exact tag before a prefix), each by title, at most 20. When nothing matches it SHALL say "No matches". Choosing a result SHALL open it and clear the box. Matches SHALL be served by `GET /api/search?q=` as `{ results: [{ id, title, place, href, matchedId?, matchedTag? }] }`; an empty query finds nothing.

#### Scenario: Search by title
- **WHEN** "searchable alarm" is typed and task "Searchable alarm" exists
- **THEN** the search lists it with its place, and choosing it opens the task and clears the box

#### Scenario: Search by ID prefix
- **WHEN** the first 8 characters of a task's ID are typed
- **THEN** the search lists the task with its full ID shown

#### Scenario: Short or inner ID text
- **WHEN** fewer than 4 characters of an ID, or characters from the middle of an ID, are typed
- **THEN** the search doesn't list it unless its title or a tag matches

#### Scenario: Nothing matches
- **WHEN** text that matches no title, ID or tag is typed
- **THEN** the search says "No matches"

#### Scenario: Search by tag
- **WHEN** "runb" is typed and page "Restart" is tagged `runbook`
- **THEN** the search lists "Restart" with "Tag: runbook"

### Requirement: Templates in the navigation
The navigation SHALL have a "Templates" item after "Home", linking to `/templates` and marked while the Templates screen or a template is open.

#### Scenario: A template is open
- **WHEN** `/templates/:id` is open
- **THEN** the navigation marks "Templates" as current
