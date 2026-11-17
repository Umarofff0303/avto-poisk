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
    sitemap: 'https://engineering-strict-humidity-administrative.trycloudflare.com/sitemap.xml',
  };
}
