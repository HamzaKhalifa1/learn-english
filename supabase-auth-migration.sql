-- ============================================================
-- Optional Migration: Add Google / Gmail Account Columns to Supabase
-- Run this in Supabase Dashboard -> SQL Editor
-- (Note: The app works immediately even before running this script,
--  and stores full Gmail & avatar columns cleanly once applied.)
-- ============================================================

ALTER TABLE public.app_users
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS google_id TEXT,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS auth_provider TEXT NOT NULL DEFAULT 'guest';

CREATE UNIQUE INDEX IF NOT EXISTS idx_app_users_email ON public.app_users (email);
CREATE UNIQUE INDEX IF NOT EXISTS idx_app_users_google_id ON public.app_users (google_id);

-- Backfill auth_provider for any existing Google-linked accounts
UPDATE public.app_users
SET auth_provider = 'google'
WHERE session_token LIKE 'google:%';
