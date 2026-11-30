import type { MetadataRoute } from 'next'
import { publicEnv } from '@/lib/env'

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date()
  return ['', '/pricing', '/signup', '/login', '/terms', '/privacy'].map((path) => ({
    url: `${publicEnv.appUrl}${path}`,
    lastModified: now,
    changeFrequency: path === '' || path === '/pricing' ? 'weekly' : 'yearly',
    priority: path === '' ? 1 : path === '/pricing' ? 0.8 : 0.3,
  }))
}
