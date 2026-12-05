-- D1 Migration 0001_initial_schema.sql
-- Portfolio database schema for Cloudflare D1

-- 1. Allowed authors table (supports GitHub username validation)
CREATE TABLE IF NOT EXISTS allowed_authors (
  github_username TEXT PRIMARY KEY COLLATE NOCASE,
  github_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Pre-populate default owner username
INSERT OR IGNORE INTO allowed_authors (github_username) VALUES ('BB00GIE');

-- 2. User sessions table (for secure server-side session management)
CREATE TABLE IF NOT EXISTS user_sessions (
  id TEXT PRIMARY KEY,
  github_username TEXT NOT NULL COLLATE NOCASE,
  github_id TEXT,
  user_metadata TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_sessions_expires ON user_sessions(expires_at);

-- 3. Resume Profile table
CREATE TABLE IF NOT EXISTS resume_profile (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  summary TEXT NOT NULL CHECK (length(summary) BETWEEN 1 AND 700),
  updated_by TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Pre-populate default resume profile
INSERT OR IGNORE INTO resume_profile (id, summary) VALUES (
  1,
  'Full Stack Software Engineer with over 4 years of experience designing, building, and scaling enterprise software solutions. Proven track record of leveraging data-driven methodologies, predictive algorithms, and responsive system design to optimize product features, reduce infrastructure latency, and drive seamless cross-functional execution.'
);

-- 4. Work Experience table (matches Supabase work_experience schema, using JSON text for array fields)
CREATE TABLE IF NOT EXISTS work_experience (
  id TEXT PRIMARY KEY,
  company TEXT NOT NULL CHECK (length(company) BETWEEN 1 AND 160),
  role TEXT NOT NULL CHECK (length(role) BETWEEN 1 AND 160),
  location TEXT,
  start_date TEXT NOT NULL,
  end_date TEXT,
  description TEXT,
  highlights TEXT NOT NULL DEFAULT '[]',
  lessons_learned TEXT NOT NULL DEFAULT '[]',
  technologies TEXT NOT NULL DEFAULT '[]',
  source_repo TEXT,
  include_in_resume INTEGER NOT NULL DEFAULT 1 CHECK (include_in_resume IN (0, 1)),
  original_resume_bullets TEXT NOT NULL DEFAULT '[]',
  resume_bullets TEXT NOT NULL DEFAULT '[]',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_work_exp_sort ON work_experience(sort_order, start_date DESC);
CREATE INDEX IF NOT EXISTS idx_work_exp_source ON work_experience(source_repo);

-- 5. Project Updates table (matches Supabase project_updates)
CREATE TABLE IF NOT EXISTS project_updates (
  id TEXT PRIMARY KEY,
  repo_full_name TEXT NOT NULL,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  body TEXT CHECK (body IS NULL OR length(body) BETWEEN 1 AND 10000),
  image_url TEXT,
  author_username TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (body IS NOT NULL OR image_url IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_updates_repo ON project_updates(repo_full_name, created_at DESC);
