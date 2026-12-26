-- Templates for new tasks and pages, shared by every project.
CREATE TABLE templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  -- A task kind, or 'page'.
  applies_to TEXT NOT NULL CHECK (applies_to IN ('exploration', 'update', 'work', 'chore', 'page')),
  -- Put in front of new titles, with a space.
  title_prefix TEXT,
  -- The page holding the body: an owned root (owner_kind 'template', owner_id = id).
  body_page_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX templates_by_name ON templates (applies_to, name COLLATE NOCASE);
