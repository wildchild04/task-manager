## MODIFIED Requirements

### Requirement: App shell and navigation
Every page SHALL render inside an app shell. Its navigation SHALL start with a "Home" item linking to the home route (marked when it is open), and SHALL then list the containers by mode: one group per mode that has containers, headed by the mode's label, in the modes' order, each listing that mode's top-level containers in its order (oldest or newest first), each linking to `/projects/:projectId`. While a container (or one of its sub-projects, tasks or documents) is open, the navigation SHALL also list that container's sections, with the current one marked: Home, then a list for each kind its mode offers in the mode's order (Explorations, Updates, Work, Chores, Tickets), then Knowledge library, followed by the knowledge library as a tree of documents linking to `/pages/:pageId`, with the open document marked and its ancestors expanded; and, when the container has sub-projects, an item named as its mode names them ("Sub-projects", or "Root causes" for On-call) listing them, each linking to its home, with the open one marked. The workspace's pages SHALL be listed in a separate "Pages" group, always shown (saying when there are none), as a tree: the top-level pages in order, each with the pages nested in it at any depth, each linking to `/pages/:pageId`, with the open page marked and its ancestors expanded. Above the navigation, a top bar SHALL name the workspace (linking to the home route), offer a "New" menu for creating a project (with its title and mode, then opened) or a top-level page (titled, added after the other top-level pages, then opened), switch the theme mode, and offer a "Settings" item that opens `/settings`. The home route `/` SHALL list the projects (see the project-screens capability), or an empty state explaining how to create a project or seed sample data when there are none.

#### Scenario: Navigation lists projects
- **WHEN** Personal containers "Taskhub" and "Garden" exist
- **THEN** the navigation shows both, in that order, as links under "Personal"

#### Scenario: Navigation groups by mode
- **WHEN** Personal container "Garden" and Project work container "Taskhub" exist
- **THEN** the navigation shows "Personal" with "Garden", then "Project work" with "Taskhub", and no group for a mode without containers

#### Scenario: Project sections
- **WHEN** a chores list of Personal container "Taskhub" is open
- **THEN** the navigation shows Taskhub's sections with "Chores" marked as current

#### Scenario: Project work sections
- **WHEN** Project work container "Taskhub" with sub-project "Editor" is open
- **THEN** its sections are Home, Work and Knowledge library, followed by "Sub-projects" listing "Editor"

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
- **WHEN** "Meeting notes" is created from the "New" menu while a project's work list is open
- **THEN** the browser is on the new page, and the "Pages" group lists it after the other top-level pages

#### Scenario: Create a project from the navigation
- **WHEN** "Garden" is created in mode Personal from the "New" menu while another project is open
- **THEN** the browser is on Garden's home, and the navigation lists it under "Personal"

#### Scenario: Open settings from the top bar
- **WHEN** the top bar's "Settings" item is chosen
- **THEN** the browser is on `/settings`
