import type { Metadata } from 'next';
import type { PageSeo } from './page-builder';
import { DEFAULT_OG_IMAGE } from '@/config/site';

export function withPageSeo(base: Metadata, seo?: PageSeo): Metadata {
  if (!seo) return base;
  const { title, description } = seo;
  return {
    ...base, title: { absolute: title }, description,
    openGraph: { ...base.openGraph, title, description },
    twitter: { card: 'summary_large_image', images: [DEFAULT_OG_IMAGE], ...base.twitter, title, description },
  };
}
