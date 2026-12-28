/** @type {import('next').NextConfig} */
const nextConfig = {
  // ESLint is not part of the MVP; TypeScript checking during build stays enabled.
  eslint: { ignoreDuringBuilds: true },
  // Prisma loads its WebAssembly query compiler from disk at run time. Next.js does not
  // notice that dependency, so without this line the file is missing on serverless hosting.
  outputFileTracingIncludes: {
    '/**': ['./node_modules/.prisma/client/*.wasm'],
  },
  async headers() {
    return [
      {
        // The customer link contains a secret token: don't leak it via Referer
        // to external sites, and forbid indexing/caching.
        source: '/report/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Cache-Control', value: 'private, no-store' },
        ],
      },
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ];
  },
};

export default nextConfig;
