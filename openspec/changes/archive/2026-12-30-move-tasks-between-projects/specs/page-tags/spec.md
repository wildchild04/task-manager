## MODIFIED Requirements

### Requirement: Project tag on creation
A page created inside a project SHALL get the project's title, normalised, as a tag: its home page, a task's description page, a library document, and a page nested in any of them. A title that doesn't make a valid tag SHALL add none. The project tag SHALL be an ordinary tag: once removed it stays removed. When a task moves to another project, its description page's tag for the old project SHALL be replaced by the new project's, if it still has it. Workspace pages SHALL get no tag, and pages that already existed SHALL be left as they are.

#### Scenario: Library document
- **WHEN** a document is created in the library of project "Taskhub"
- **THEN** it is tagged `taskhub`

#### Scenario: Workspace page
- **WHEN** a workspace page is created outside any project
- **THEN** it has no tags
