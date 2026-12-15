CREATE TABLE public.guest_grade_receipts (
  test_id uuid NOT NULL CONSTRAINT guest_grade_receipts_test_id_mock_tests_id_fk REFERENCES public.mock_tests(id) ON DELETE CASCADE,
  client_attempt_uid uuid NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT guest_grade_receipts_test_id_client_attempt_uid_pk PRIMARY KEY (test_id, client_attempt_uid)
);
--> statement-breakpoint
ALTER TABLE public.guest_grade_receipts ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.guest_grade_receipts FROM anon, authenticated;
--> statement-breakpoint
CREATE INDEX guest_grade_receipts_age ON public.guest_grade_receipts(received_at);
