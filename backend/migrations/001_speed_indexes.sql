-- Skillstair speed job, part 4: indexes (they make the database find rows by user, lesson, track and date without reading whole tables).
--
-- DO YOU HAVE TO RUN THIS?  No. The backend creates any missing index by itself every time it starts (create_tables in database.py),
-- so restarting the backend on Render is enough. Run this file in the Supabase SQL editor only if you want the indexes right now,
-- without waiting for a restart. It is safe to run many times: every line says IF NOT EXISTS, and nothing is deleted or changed.
--
-- How: Supabase dashboard -> SQL Editor -> New query -> paste everything below -> Run.

CREATE INDEX IF NOT EXISTS ix_chapters_track_position          ON chapters (track_id, position);
CREATE INDEX IF NOT EXISTS ix_quiz_questions_chapter           ON quiz_questions (chapter_id);
CREATE INDEX IF NOT EXISTS ix_quiz_questions_track             ON quiz_questions (track_id);
CREATE INDEX IF NOT EXISTS ix_quiz_attempts_user_chapter       ON quiz_attempts (user_id, chapter_id);
CREATE INDEX IF NOT EXISTS ix_chapter_progress_user_completed  ON chapter_progress (user_id, completed_at);
CREATE INDEX IF NOT EXISTS ix_projects_track_position          ON projects (track_id, position);
CREATE INDEX IF NOT EXISTS ix_chat_messages_user_kind_project  ON chat_messages (user_id, kind, project_id);
CREATE INDEX IF NOT EXISTS ix_chat_messages_user_created       ON chat_messages (user_id, created_at);
CREATE INDEX IF NOT EXISTS ix_opportunities_status_created     ON opportunities (status, created_at);
-- (chapter_progress, project_progress and saved_opportunities already have an index on user_id from their UNIQUE rules, and certificates.user_id is UNIQUE.)
