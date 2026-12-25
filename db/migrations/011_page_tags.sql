-- Tags on pages: any page (workspace pages, documents, tasks' descriptions, projects' home pages).
CREATE TABLE page_tags (
  -- The page's block. Its tags are dropped with it by the tags domain.
  page_id TEXT NOT NULL,
  -- Normalised: trimmed, single spaces, lower case, 1 to 60 characters, no comma.
  tag TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (page_id, tag)
) WITHOUT ROWID;

CREATE INDEX page_tags_by_tag ON page_tags (tag);
