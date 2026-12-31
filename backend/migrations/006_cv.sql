-- Skillstair: the CV builder (job "CV builder"). One private CV for each learner.
--
-- YOU MUST RUN THIS ONE YOURSELF. Unlike the older files, the backend does NOT make this table when it starts (see create_tables in database.py),
-- because a table made that way would not have row level security. Until you run this, the CV page says it is not set up yet.
-- It only adds a table and never changes or deletes existing data. It is safe to run more than once.
--
-- HOW: Supabase dashboard > SQL Editor > New query > paste everything below > Run.
--
-- LINE BY LINE
--   user_id ... PRIMARY KEY     one CV for each learner
--   ON DELETE CASCADE           when a learner's profile is removed, their CV is removed with it
--   content                     the whole CV (contact, summary, education, experience, projects, skills, certificates, extras, links)
--   ENABLE ROW LEVEL SECURITY   with NO policy after it: Supabase's public keys (anon and signed-in) can read and write NOTHING here.
--                               Only the backend reaches it, because it connects as the database user that owns the table,
--                               and the backend only ever asks for the CV of the learner who is signed in.
-- BEGIN and COMMIT: both lines happen together, so the table never exists without row level security.

BEGIN;

CREATE TABLE IF NOT EXISTS cvs (
    user_id    VARCHAR PRIMARY KEY REFERENCES profiles (id) ON DELETE CASCADE,
    content    JSON NOT NULL DEFAULT '{}',
    updated_at TIMESTAMP NOT NULL DEFAULT now()
);

ALTER TABLE cvs ENABLE ROW LEVEL SECURITY;

COMMIT;
