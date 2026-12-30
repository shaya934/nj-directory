import type { NextConfig } from 'next'

const config: NextConfig = {
  serverExternalPackages: ['pg', '@electric-sql/pglite'],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      // Claim and reset links are secrets, so never leak them in a referrer.
      { source: '/claim/:path*', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] },
      { source: '/reset/:path*', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] },
    ]
  },
}

export default config
