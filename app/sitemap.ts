import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/seo';

/** Only the public pages are listed; the app itself is private (noindex). */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: new URL('/', siteUrl()).toString(), lastModified: new Date(), changeFrequency: 'weekly', priority: 1 },
    ...['/privacy', '/terms'].map((p) => ({ url: new URL(p, siteUrl()).toString(), changeFrequency: 'yearly' as const, priority: 0.2 })),
  ];
}
