## ADDED Requirements

### Requirement: Templates in the navigation
The navigation SHALL have a "Templates" item after "Home", linking to `/templates` and marked while the Templates screen or a template is open.

#### Scenario: A template is open
- **WHEN** `/templates/:id` is open
- **THEN** the navigation marks "Templates" as current
