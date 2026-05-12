-- Snapshots: full project state captured after each AI turn for rollback
CREATE TABLE public.ai_project_snapshots (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL,
  user_id UUID NOT NULL,
  label TEXT,
  files JSONB NOT NULL DEFAULT '[]'::jsonb,
  file_count INTEGER NOT NULL DEFAULT 0,
  total_bytes INTEGER NOT NULL DEFAULT 0,
  message_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_ai_snap_project ON public.ai_project_snapshots(project_id, created_at DESC);

ALTER TABLE public.ai_project_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users view own snapshots"
  ON public.ai_project_snapshots FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "users insert own snapshots"
  ON public.ai_project_snapshots FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "users delete own snapshots"
  ON public.ai_project_snapshots FOR DELETE
  USING (auth.uid() = user_id);

-- Per-request AI usage tracking
CREATE TABLE public.ai_project_usage (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL,
  user_id UUID NOT NULL,
  action TEXT NOT NULL,                  -- 'build', 'image', 'fix', 'self-test'
  model TEXT,
  prompt_tokens INTEGER NOT NULL DEFAULT 0,
  completion_tokens INTEGER NOT NULL DEFAULT 0,
  mc_cost NUMERIC(10,4) NOT NULL DEFAULT 0,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_ai_usage_project ON public.ai_project_usage(project_id, created_at DESC);
CREATE INDEX idx_ai_usage_user ON public.ai_project_usage(user_id, created_at DESC);

ALTER TABLE public.ai_project_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users view own usage"
  ON public.ai_project_usage FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "users insert own usage"
  ON public.ai_project_usage FOR INSERT
  WITH CHECK (auth.uid() = user_id);