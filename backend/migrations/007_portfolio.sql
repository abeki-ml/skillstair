-- Skillstair: portfolio details (job "portfolio form").
--
-- YOU MUST RUN THIS ONE YOURSELF (like 006_cv.sql). The backend does NOT make these tables when it starts, because a table made that way
-- would not have row level security. Until you run it, the portfolio form says it is not set up yet; portfolios that are public now keep working.
-- It only adds tables and a storage bucket, and never changes or deletes existing data. It is safe to run more than once.
--
-- HOW: Supabase dashboard > SQL Editor > New query > paste everything below > Run.
--
-- LINE BY LINE
--   portfolios              one for each learner: the draft they are typing and the copy they published
--   slug ... UNIQUE         the readable link /p/<slug>; two learners can never have the same one
--   taken_down              an admin hid this portfolio (hidden on every link, whatever the learner chooses)
--   portfolio_slugs         every link name a learner has had, so old links keep working and stay theirs
--   ON DELETE CASCADE       when a learner's profile is removed, these rows are removed with it
--   ENABLE ROW LEVEL SECURITY with NO policy: Supabase's public keys (anon and signed-in) can read and write NOTHING here.
--                           Only the backend reaches the tables, as the database user that owns them.
--   storage.buckets         a PRIVATE bucket "portfolio" for project pictures and portfolio photos (2 MB, JPEG only).
--                           NO storage policy is made for it, so only the backend (service role key) can read or write it.

BEGIN;

CREATE TABLE IF NOT EXISTS portfolios (
    user_id         VARCHAR PRIMARY KEY REFERENCES profiles (id) ON DELETE CASCADE,
    slug            VARCHAR NOT NULL UNIQUE,
    draft           JSON NOT NULL DEFAULT '{}',
    published       JSON,
    published_at    TIMESTAMP,
    taken_down      BOOLEAN NOT NULL DEFAULT FALSE,
    takedown_reason VARCHAR NOT NULL DEFAULT '',
    updated_at      TIMESTAMP NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS portfolio_slugs (
    slug       VARCHAR PRIMARY KEY,
    user_id    VARCHAR NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
    created_at TIMESTAMP NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_portfolio_slugs_user_id ON portfolio_slugs (user_id);

ALTER TABLE portfolios ENABLE ROW LEVEL SECURITY;
ALTER TABLE portfolio_slugs ENABLE ROW LEVEL SECURITY;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('portfolio', 'portfolio', false, 2097152, ARRAY['image/jpeg'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = 2097152, allowed_mime_types = ARRAY['image/jpeg'];

COMMIT;
