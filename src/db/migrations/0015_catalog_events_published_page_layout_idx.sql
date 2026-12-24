CREATE INDEX IF NOT EXISTS "catalog_events_published_page_layout_idx"
  ON "public"."catalog_events" ((("content" #>> '{layout,page}')), "sequence" DESC)
  WHERE (("content"->>'kind' = 'page') AND ("action" = 'publish'));
