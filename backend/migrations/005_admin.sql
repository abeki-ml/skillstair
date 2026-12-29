-- Skillstair: the tables and columns of the admin area (job "complete admin area").
--
-- YOU DO NOT HAVE TO RUN THIS. The backend does exactly the same by itself every time it starts (create_tables in database.py),
-- and it only ADDS things: it never deletes or changes data. This file is here so you can see what is added, or run it by hand
-- if you prefer to prepare the database before deploying. It is safe to run more than once ("IF NOT EXISTS").
--
-- HOW: Supabase dashboard > SQL Editor > New query > paste everything below > Run.
--
-- LINE BY LINE
--   ALTER TABLE ... ADD COLUMN IF NOT EXISTS   adds one new column to a table that already exists (old rows get the default value).
--   CREATE TABLE IF NOT EXISTS                 makes a new table only when it is not there yet.
--   REFERENCES profiles(id)                    the row belongs to a learner: the database refuses a row for someone who does not exist.

BEGIN;

-- 1. profiles.disabled: an admin paused this account (every private route then answers "This account has been paused")
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS disabled BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. opportunities.tags: words like "remote, beginner" typed by the admin, separated by commas
ALTER TABLE opportunities ADD COLUMN IF NOT EXISTS tags TEXT NOT NULL DEFAULT '';

-- 3. admin_activity: who did what and when (the admin "Activity" tab). Never holds learner messages or passwords.
CREATE TABLE IF NOT EXISTS admin_activity (
    id SERIAL PRIMARY KEY,
    admin_id VARCHAR NOT NULL,
    admin_name VARCHAR NOT NULL DEFAULT '',
    action VARCHAR NOT NULL,
    target VARCHAR NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_admin_activity_created_at ON admin_activity (created_at);

-- 4. announcements: the banner at the top of Home (text, optional https link, first day, last day; no last day = until deleted)
CREATE TABLE IF NOT EXISTS announcements (
    id SERIAL PRIMARY KEY,
    text VARCHAR NOT NULL,
    link VARCHAR NOT NULL DEFAULT '',
    starts_on DATE NOT NULL,
    ends_on DATE,
    created_by VARCHAR NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT now()
);

-- 5. announcement_dismissals: a learner pressed "Dismiss" (that banner never comes back for them)
CREATE TABLE IF NOT EXISTS announcement_dismissals (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR NOT NULL REFERENCES profiles(id),
    announcement_id INTEGER NOT NULL REFERENCES announcements(id),
    UNIQUE (user_id, announcement_id)
);

-- 6. ai_limit_hits: one row each time a learner was stopped by the hourly limit of Ask Steppy (only who and when, never what they asked)
CREATE TABLE IF NOT EXISTS ai_limit_hits (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR NOT NULL REFERENCES profiles(id),
    created_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_ai_limit_hits_created_at ON ai_limit_hits (created_at);

COMMIT;

-- NOTHING ELSE changes: lessons, quizzes, learners' progress and opportunities stay exactly as they are.
-- To make the first admin (once): UPDATE profiles SET is_admin = true WHERE id = '<the user id from Authentication > Users>';
