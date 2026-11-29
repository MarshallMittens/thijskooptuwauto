-- Mail scheduling uses the existing Supabase database, without a paid Vercel cron.
-- Environment-specific Vault secrets and the job are configured separately.
create extension if not exists pg_cron with schema pg_catalog;
-- A synchronous HTTP call keeps the bearer header out of pg_net's public queue.
-- The http extension remains outside the API's exposed schemas.
create extension if not exists http with schema extensions;
