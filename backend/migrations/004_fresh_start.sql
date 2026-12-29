-- Skillstair: ONE-TIME cleanup of every learner's data, for a fresh start.
--
-- RUN THIS ONLY WHEN YOU WANT TO ERASE ALL LEARNERS. It cannot be undone.
-- It is NOT run by the app and I (the assistant) never run it: you run it, by hand.
--
-- WHY IT IS NEEDED
--   Deleting users in Supabase (Authentication > Users) only deletes their LOGIN (the table auth.users).
--   Our own tables point at "profiles", and "profiles" has no link to auth.users, so nothing here is removed
--   automatically. Without this script the old learners' progress, XP and certificates would stay in the database forever.
--
-- WHAT IT NEVER TOUCHES (course content stays exactly as it is)
--   tracks, chapters (the lessons), quiz_questions, projects, opportunities (the real opportunities you added), announcements (the banners you wrote).
--
-- HOW: Supabase dashboard > SQL Editor > New query > paste everything below > Run.
-- Afterwards: Storage > bucket "avatars" > select all folders > Delete (SQL cannot remove the picture files), then Authentication > Users > select all > Delete.
--
-- LINE BY LINE
--   BEGIN / COMMIT      Everything between them happens as ONE step: if any line fails, nothing at all is deleted.
--   DELETE FROM x       Removes every row of table x (the table itself stays). The order matters: the tables that point at "profiles" go
--                       first, and "profiles" goes last, otherwise the database refuses (a row may not point at something that is gone).
--   to_regclass(...)    Asks "does this table exist?". The tables added by later jobs (the admin ones) are only cleaned when they exist,
--                       so this script never fails on a database that does not have them.

BEGIN;

DELETE FROM track_interest;       -- "Notify me when it's ready" requests
DELETE FROM quiz_attempts;        -- every quick check and every quiz answer a learner gave
DELETE FROM chapter_progress;     -- which lessons each learner finished (this is also what the XP and the streak are counted from)
DELETE FROM project_progress;     -- project milestones and submissions
DELETE FROM chat_messages;        -- Ask Steppy and Project Coach conversations
DELETE FROM saved_opportunities;  -- opportunities learners saved
DELETE FROM certificates;         -- certificates (their public verify addresses stop working)

DO $$
BEGIN
    IF to_regclass('public.announcement_dismissals') IS NOT NULL THEN DELETE FROM announcement_dismissals; END IF;  -- "dismissed" banners
    IF to_regclass('public.ai_limit_hits') IS NOT NULL THEN DELETE FROM ai_limit_hits; END IF;                      -- "hourly limit reached" records of Ask Steppy
    IF to_regclass('public.admin_activity') IS NOT NULL THEN DELETE FROM admin_activity; END IF;                    -- the admin action log
END $$;

DELETE FROM profiles;             -- the learners themselves: name, track, goal, hours per week, theme/data-saver choices, photo address, admin flag

COMMIT;

-- CHECK (run after, it should show 0 for every line):
--   SELECT (SELECT count(*) FROM profiles) AS profiles, (SELECT count(*) FROM chapter_progress) AS progress, (SELECT count(*) FROM certificates) AS certificates;
-- And these must STILL be more than 0 (the course is untouched):
--   SELECT (SELECT count(*) FROM chapters) AS lessons, (SELECT count(*) FROM quiz_questions) AS quiz_questions, (SELECT count(*) FROM tracks) AS tracks;
