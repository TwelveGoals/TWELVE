-- Test clock on staging (#32). Paste into the SQL Editor of twelve-staging, run one line at a time.
-- The clock moves the whole of staging, for everyone, until it is reset.

-- Where the clock stands
select public.app_now(), public.test_clock_status();

-- Jump to a moment. Time keeps running from there. Times are UTC unless a zone is given.
select private.set_test_clock('2026-11-30 23:50 Asia/Jerusalem');

-- Back to the real time
select private.reset_test_clock();

-- Once per staging project, never in production: allow the clock to move.
-- insert into private.environment (name) values ('staging');
