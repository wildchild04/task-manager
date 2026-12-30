# task-templates Specification

## Purpose
Templates that new tasks and pages can start from, and the screens that manage them.
## Requirements
### Requirement: Templates
The workspace SHALL keep templates, each with a name, what it applies to (one task kind: exploration, update, work or chore; or `page`), an optional title prefix, and a body page. Templates SHALL be global: every project SHALL see the same templates. A name SHALL be required, at most 100 characters, and unique (ignoring case) among the templates that apply to the same thing; a title prefix SHALL be at most 50 characters. The body page SHALL be an owned root (owner kind `template`) edited with the block editor and holding any block type; it SHALL NOT be deletable on its own, and deleting a template SHALL delete its body page. Template body pages SHALL NOT be listed as workspace pages or library documents, take tags, or hold other pages. Names and prefixes SHALL be stored trimmed, with single spaces.

#### Scenario: Several templates for one kind
- **WHEN** templates "Bug" and "Feature request" are created, both applying to work
- **THEN** both are kept, and a third work template named "bug" is refused as a duplicate

#### Scenario: The same name for different kinds
- **WHEN** a work template "Investigation" exists and a chore template "Investigation" is created
- **THEN** both are kept

#### Scenario: Body page is protected
- **WHEN** a block batch tries to delete a template's body page
- **THEN** the batch is refused, and the template keeps its body

### Requirement: Creating from a template
Creating a task or a page SHALL optionally take a template. The template SHALL apply to the new task's kind, or to `page` for a page; otherwise creation SHALL be refused, naming what the template applies to. The new task's or page's body SHALL start with a copy of the template's body blocks, with fresh block IDs, in the same order and nesting, references keeping their targets. A title prefix SHALL be put in front of the title, followed by a space, unless the title already starts with it (ignoring case, and not in the middle of a word). The copy SHALL keep no link to the template: later edits to the template, or deleting it, SHALL NOT change tasks or pages already created from it. A template SHALL set nothing else about the task (no tags, schedule or urgency).

#### Scenario: A bug from the Bug template
- **WHEN** work "Login fails" is created from template "Bug" (prefix `[bug]`, body: a "Steps to reproduce" heading and a to-do)
- **THEN** the task is titled "[bug] Login fails" and its body holds the heading and the to-do

#### Scenario: Title already has the prefix
- **WHEN** work "[Bug] Login fails" is created from template "Bug" with prefix `[bug]`
- **THEN** the title stays "[Bug] Login fails"

#### Scenario: Wrong kind
- **WHEN** a chore is created with a template that applies to work
- **THEN** creation is refused and no task is created

#### Scenario: Later edits don't reach existing tasks
- **WHEN** a task is created from a template, then the template's body is edited
- **THEN** the task's body is unchanged, and a task created after the edit gets the edited body

#### Scenario: Deleting a template
- **WHEN** a template is deleted after a task was created from it
- **THEN** the task keeps its body and title

### Requirement: Templates in the create dialogs
Each New task dialog SHALL show a Template select when at least one template applies to its kind, listing those templates by name with "Blank" first and selected by default. The New page dialog (workspace pages) and the library's New document dialog SHALL do the same with the `page` templates. A dialog with no matching templates SHALL show no Template select. The selected template's title prefix SHALL be shown as the select's description. A rejected submission SHALL keep the selected template.

#### Scenario: Only the kind's templates
- **WHEN** work templates "Bug" and "Feature request" and a chore template "Alarm" exist, and the New work dialog is opened
- **THEN** its Template select offers Blank, Bug and Feature request, and not Alarm

#### Scenario: No templates for a kind
- **WHEN** no template applies to explorations and the New exploration dialog is opened
- **THEN** it has no Template select

#### Scenario: A page from a template
- **WHEN** a library document is created from a `page` template
- **THEN** the document opens with the template's body and prefixed title

### Requirement: Templates screen
A Templates screen at `/templates`, linked from the side navigation, SHALL list every template in a table with its name, what it applies to and its title prefix, ordered by what it applies to (task kinds in their usual order, then pages) and then by name, and "No templates yet" when there are none. It SHALL create a template (name, applies to, optional title prefix) and open it, and SHALL delete a template after a confirmation saying tasks and pages already created from it are kept. A template's screen at `/templates/:id` SHALL edit its name, what it applies to and its title prefix, and its body with the block editor; saved edits SHALL apply only to tasks and pages created afterwards.

#### Scenario: Create and fill a template
- **WHEN** a work template "Bug" is created on the Templates screen and a heading is typed into its body
- **THEN** the template's screen shows the heading, and the Templates screen lists "Bug" as applying to Work

#### Scenario: Delete a template
- **WHEN** a template is deleted and the confirmation is accepted
- **THEN** it is gone from the Templates screen and from the create dialogs

#### Scenario: Change what it applies to
- **WHEN** template "Bug" is changed from work to chores
- **THEN** the New chore dialog offers it and the New work dialog doesn't
