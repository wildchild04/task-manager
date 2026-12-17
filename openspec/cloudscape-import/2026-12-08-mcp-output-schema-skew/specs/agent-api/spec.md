## ADDED Requirements

### Requirement: Answers carry the app's build

Every agent API answer, errors included, SHALL carry the app's build in an `X-App-Version` header
when the app knows it (from `APP_VERSION`, set by the deploy), and no such header otherwise. The API
SHALL accept an `X-MCP-Version` request header and ignore it.

#### Scenario: Deployed app

- **WHEN** the app runs with `APP_VERSION=abc1234` and answers an agent call
- **THEN** the answer has `X-App-Version: abc1234`

#### Scenario: App without a build

- **WHEN** `APP_VERSION` is unset or empty
- **THEN** answers have no `X-App-Version` header
