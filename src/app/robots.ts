import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/listings/'],
        disallow: [
          '/api/',
          '/seller/',
          '/admin/',
          '/login',
          '/*?*q=',
          '/*?*minPrice=',
          '/*?*maxPrice=',
          '/api/security/trap', // Honeypot trap for malicious crawlers
        ],
        crawlDelay: 2,
      },
      {
        userAgent: [
          'Scrapy',
          'HttpClient',
          'Python-urllib',
          'python-requests',
          'aiohttp',
          'Go-http-client',
        ],
        disallow: ['/'],
      },
    ],
    sitemap: `${(process.env.AUTH_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://avtopoisk.uz').replace(/\/$/, '')}/sitemap.xml`,
  };
}
