## ADDED Requirements

### Requirement: The app knows its build

The deploy hook SHALL build the app image with the deployed commit's short SHA as `APP_VERSION`
(the same value it writes to the installed MCP's VERSION), and the desktop sandbox SHALL build its
image with the checkout's short SHA, followed by `+dirty` when the working tree has changes. The
value SHALL be set only in the runtime stage of the image, so it invalidates no earlier build step.

#### Scenario: Deployed build matches the installed MCP

- **WHEN** a commit is deployed and its MCP installed
- **THEN** the app's `APP_VERSION` equals the installed MCP's VERSION

#### Scenario: Sandbox from a changed tree

- **WHEN** the sandbox is deployed from a checkout at `abc1234` with uncommitted changes
- **THEN** the sandbox app's `APP_VERSION` is `abc1234+dirty`
