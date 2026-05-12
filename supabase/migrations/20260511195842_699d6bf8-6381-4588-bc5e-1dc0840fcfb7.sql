-- Connections table for storing user-linked Supabase OAuth tokens
CREATE TABLE IF NOT EXISTS public.user_supabase_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  account_email text,
  access_token text NOT NULL,
  refresh_token text NOT NULL,
  expires_at timestamptz NOT NULL,
  scope text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_supabase_connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users can view own supabase connection"
  ON public.user_supabase_connections FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "users can insert own supabase connection"
  ON public.user_supabase_connections FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "users can update own supabase connection"
  ON public.user_supabase_connections FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "users can delete own supabase connection"
  ON public.user_supabase_connections FOR DELETE
  USING (auth.uid() = user_id);

CREATE TRIGGER update_user_supabase_connections_updated_at
  BEFORE UPDATE ON public.user_supabase_connections
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Short-lived OAuth state table (CSRF protection)
CREATE TABLE IF NOT EXISTS public.supabase_oauth_states (
  state text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  redirect_to text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.supabase_oauth_states ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users can view own oauth state"
  ON public.supabase_oauth_states FOR SELECT
  USING (auth.uid() = user_id);

-- Link a build project to a specific Supabase project on the user's account
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS linked_supabase_project_ref text,
  ADD COLUMN IF NOT EXISTS linked_supabase_project_name text,
  ADD COLUMN IF NOT EXISTS linked_supabase_anon_key text,
  ADD COLUMN IF NOT EXISTS linked_supabase_url text;