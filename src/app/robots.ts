import type { MetadataRoute } from 'next'
import { publicEnv } from '@/lib/env'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/w/', '/admin', '/api/', '/review/', '/invite/', '/onboarding'],
      },
    ],
    sitemap: `${publicEnv.appUrl}/sitemap.xml`,
  }
}
