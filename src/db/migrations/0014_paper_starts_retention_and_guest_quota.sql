-- 1. Bounded per-IP-hash, per-test daily quota for guest score_histogram mutations.
-- Never stores raw IP addresses; client_key_hash is a salted SHA-256 hex digest.
CREATE TABLE public.guest_histogram_quotas (
  test_id uuid NOT NULL CONSTRAINT guest_histogram_quotas_test_id_mock_tests_id_fk REFERENCES public.mock_tests(id) ON DELETE CASCADE,
  client_key_hash text NOT NULL,
  quota_day date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT guest_histogram_quotas_pkey PRIMARY KEY (test_id, client_key_hash, quota_day)
);
--> statement-breakpoint
ALTER TABLE public.guest_histogram_quotas ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.guest_histogram_quotas FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
CREATE INDEX guest_histogram_quotas_age ON public.guest_histogram_quotas(created_at);
--> statement-breakpoint
-- 2. Bounded retention for unreferenced guest paper_starts rows while preserving
-- version immutability for all submitted test_attempts and active starts.
CREATE INDEX IF NOT EXISTS paper_starts_started_at_idx ON public.paper_starts(started_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS test_attempts_client_attempt_uid_idx ON public.test_attempts(client_attempt_uid);
--> statement-breakpoint
CREATE FUNCTION public.guard_paper_start_mutation() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'Paper start bindings are immutable';
  END IF;
  IF OLD.started_at >= now() - interval '7 days' THEN
    RAISE EXCEPTION 'Recent paper_starts rows cannot be deleted within the retention window';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.test_attempts a
    WHERE a.client_attempt_uid = OLD.client_attempt_uid
  ) THEN
    RAISE EXCEPTION 'Referenced paper_starts rows cannot be deleted';
  END IF;
  RETURN OLD;
END $$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS immutable_start ON public.paper_starts;
--> statement-breakpoint
CREATE TRIGGER immutable_start BEFORE UPDATE OR DELETE ON public.paper_starts
FOR EACH ROW EXECUTE FUNCTION public.guard_paper_start_mutation();
--> statement-breakpoint
CREATE FUNCTION public.prune_expired_paper_starts(
  batch_limit integer DEFAULT 64,
  retention interval DEFAULT interval '7 days'
) RETURNS integer
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  deleted_count integer := 0;
BEGIN
  WITH expired AS (
    SELECT ps.client_attempt_uid
    FROM public.paper_starts ps
    WHERE ps.started_at < now() - retention
      AND NOT EXISTS (
        SELECT 1 FROM public.test_attempts a
        WHERE a.client_attempt_uid = ps.client_attempt_uid
      )
    ORDER BY ps.started_at
    LIMIT GREATEST(1, LEAST(batch_limit, 500))
    FOR UPDATE SKIP LOCKED
  ), removed AS (
    DELETE FROM public.paper_starts ps
    USING expired e
    WHERE ps.client_attempt_uid = e.client_attempt_uid
    RETURNING 1
  )
  SELECT count(*)::integer INTO deleted_count FROM removed;
  RETURN deleted_count;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.prune_expired_paper_starts(integer, interval) FROM PUBLIC, anon, authenticated;
