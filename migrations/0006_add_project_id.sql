DROP TABLE IF EXISTS layerGroup;

CREATE TABLE IF NOT EXISTS layerGroup (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  is_start INTEGER NOT NULL,
  name TEXT,
  collapsed INTEGER,
  z_index INTEGER NOT NULL,
  FOREIGN KEY (project_id) REFERENCES project(id) ON DELETE CASCADE
);