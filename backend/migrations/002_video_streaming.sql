-- Skillstair speed job, part 5: adaptive video streaming (HLS) and video chapters.
--
-- DO YOU HAVE TO RUN THIS?  No. The backend adds these two columns by itself when it starts (create_tables in database.py: it only ADDS columns, never deletes).
-- Run it in the Supabase SQL editor only if you want the columns before the backend restarts. It is safe to run many times.
--
-- How: Supabase dashboard -> SQL Editor -> New query -> paste everything below -> Run.

ALTER TABLE chapters ADD COLUMN IF NOT EXISTS hls_url        TEXT NOT NULL DEFAULT '';
ALTER TABLE chapters ADD COLUMN IF NOT EXISTS video_chapters JSON NOT NULL DEFAULT '[]';
