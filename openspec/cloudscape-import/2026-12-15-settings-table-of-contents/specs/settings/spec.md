## ADDED Requirements

### Requirement: Settings page
The app SHALL have a Settings page at `/settings`, inside the app shell, headed "Settings". It SHALL group settings in sections; the first, "Reading", SHALL hold the "Table of contents" setting: a choice of "Right rail" (the default), "Minimap", "Inline contents", "Sticky breadcrumb" and "Off", each with a one-line description. Choosing an option SHALL save it at once, with no save button, and the page SHALL say that settings are saved in this browser. Until the page is hydrated it SHALL show the default.

#### Scenario: Default choice
- **WHEN** `/settings` is opened in a browser that has never saved a setting
- **THEN** "Table of contents" shows "Right rail" chosen

#### Scenario: Choosing a style
- **WHEN** "Minimap" is chosen on the Settings page and a page with headings is opened
- **THEN** the page shows the minimap and no right rail, and `/settings` still shows "Minimap" after a reload

### Requirement: Browser-local settings
Settings SHALL be stored in the browser's localStorage under one key, `ntm_settings`, as a JSON object of setting names to values, read and written only through the settings module. A missing, unreadable or unknown value SHALL fall back to the setting's default. A change SHALL apply at once to every open view in the same browser tab and to other tabs of the same browser. The server SHALL render with the defaults.

#### Scenario: Unknown value
- **WHEN** `ntm_settings` holds `{"tableOfContents":"sidebar"}`
- **THEN** the table of contents setting reads as "Right rail"

#### Scenario: Unreadable storage
- **WHEN** `ntm_settings` holds text that isn't JSON
- **THEN** every setting reads as its default, and saving a setting replaces the text with valid JSON
