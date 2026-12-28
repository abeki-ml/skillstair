-- Skillstair: "Notify me when it's ready" on tracks that are coming soon.
--
-- DO YOU HAVE TO RUN THIS?  No. The backend makes this table by itself when it starts (create_tables in database.py).
-- Run it in the Supabase SQL editor only if you want the table before the backend restarts. It is safe to run many times.
-- It adds a table and never deletes anything.
--
-- How: Supabase dashboard -> SQL Editor -> New query -> paste everything below -> Run.

CREATE TABLE IF NOT EXISTS track_interest (
    id         SERIAL PRIMARY KEY,
    user_id    VARCHAR NOT NULL REFERENCES profiles (id),
    track_id   VARCHAR NOT NULL REFERENCES tracks (id),
    created_at TIMESTAMP NOT NULL DEFAULT now(),
    UNIQUE (user_id, track_id)
);
