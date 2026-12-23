export async function revalidatePublicCaches(
  siteUrl: string,
  adminSecret: string,
  slugs: readonly string[],
): Promise<void> {
  const revalidateUrl = new URL('/api/admin/revalidate/', siteUrl);
  const request = (tags: string[]) => fetch(revalidateUrl, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(20_000),
    headers: {
      'content-type': 'application/json',
      'x-admin-secret': adminSecret,
    },
    body: JSON.stringify({ tags }),
  });

  try {
    const response = await request(['catalog']);
    if (!response.ok) throw new Error(`catalog (HTTP ${response.status})`);
  } catch (error) {
    throw new Error(`Catalog invalidation failed: ${error instanceof Error ? error.message : 'request failed'}`);
  }

  for (let offset = 0; offset < slugs.length; offset += 3) {
    const failedSlugs = (await Promise.all(slugs.slice(offset, offset + 3).map(async slug => {
      try {
        const response = await request([`mock:${slug}`]);
        return response.ok ? null : `${slug} (HTTP ${response.status})`;
      } catch {
        return `${slug} (request failed)`;
      }
    }))).filter((failure): failure is string => failure !== null);
    if (failedSlugs.length) {
      throw new Error(`Paper cache revalidation failed for: ${failedSlugs.join(', ')}`);
    }
  }
  console.info(`Invalidated the catalog once and revalidated ${slugs.length} paper cache tags.`);
}
