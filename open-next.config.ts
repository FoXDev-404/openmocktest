import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache';

// Prerendered pages are served from Workers Static Assets through cache
// interception, which skips the NextServer entirely. Measured CPU drops from
// ~27 ms to ~4 ms, keeping renders inside the Workers Free 10 ms budget.
// See qa-audit/evidence/wave0/cpu-lab-results.md.
//
// The static-assets cache is read-only, so `revalidate` cannot revalidate:
// catalog content is frozen at build time and refreshes on the next deploy.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
