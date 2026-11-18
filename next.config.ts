import type { NextConfig } from 'next';

const securityHeaders = [
  // 1. Clickjacking protection: allow Telegram WebApp iframes while blocking third-party clickjacking
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://telegram.org https://*.telegram.org https://challenges.cloudflare.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https: http:",
      "connect-src 'self' https://telegram.org https://*.telegram.org https://*.trycloudflare.com wss://*.trycloudflare.com http://localhost:* ws://localhost:* http://127.0.0.1:* ws://127.0.0.1:*",
      "frame-src 'self' https://telegram.org https://*.telegram.org https://oauth.telegram.org",
      "frame-ancestors 'self' https://web.telegram.org https://*.telegram.org https://*.trycloudflare.com",
    ].join('; '),
  },
  // 2. Prevent MIME type sniffing (antivirus / polyglot attacks)
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  // 3. Referrer Policy
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
  // 4. Permissions Policy (disable camera/mic unless explicitly required)
  {
    key: 'Permissions-Policy',
    value: 'camera=(self), microphone=(), geolocation=(self), payment=()',
  },
  // 5. Strict Transport Security (HSTS)
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=31536000; includeSubDomains; preload',
  },
  // 6. XSS Protection legacy fallback
  {
    key: 'X-XSS-Protection',
    value: '1; mode=block',
  },
];

const nextConfig: NextConfig = {
  distDir: process.env.AVTOPOISK_DIST_DIR || '.next',
  output: 'standalone',
  reactStrictMode: true,
  allowedDevOrigins: [
    'engineering-strict-humidity-administrative.trycloudflare.com',
    '*.trycloudflare.com',
    'localhost:3000',
    '127.0.0.1:3000',
  ],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
      },
    ],
  },
  experimental: {
    cpus: 2,
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
