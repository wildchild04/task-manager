-- What happened to a task besides its transitions, which keep their own table: created, renamed, edited, commented
-- on, referenced, rescheduled, suggested on. Tasks made before this have none for what happened until then.
CREATE TABLE task_events (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks (id),
  type TEXT NOT NULL,
  actor_kind TEXT NOT NULL CHECK (actor_kind IN ('human', 'agent')),
  actor_name TEXT,
  -- What it was about: a comment, a suggestion, a referenced entity. No foreign key: it can be deleted later.
  target_id TEXT,
  -- A short value to show, such as the new title.
  detail TEXT,
  at TEXT NOT NULL,
  CHECK ((actor_kind = 'agent') = (actor_name IS NOT NULL))
);

CREATE INDEX task_events_task ON task_events (task_id, at);
