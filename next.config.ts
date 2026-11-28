import type { NextConfig } from 'next';
import { readFileSync } from 'node:fs';

// App version shown in Settings and on tutorial videos: package.json is the single source.
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: { NEXT_PUBLIC_APP_VERSION: version },
  // Next 16 builds with Turbopack by default.
  turbopack: {},
  // Do not auto-generate AGENTS.md when `next dev` detects a coding agent.
  agentRules: false,
  // Let phones on the same Wi-Fi load the dev server (Next blocks non-localhost dev requests by default).
  allowedDevOrigins: ['192.168.1.4', '192.168.1.*'],
  typescript: {
    ignoreBuildErrors: false,
  },
  output: 'standalone',
  transpilePackages: ['motion'],
  // The admin panel: never framed, never indexed, no referrer leaks. (The data itself is protected
  // by the server: every /admin/* API checks a verified super-admin token.)
  async headers() {
    return [
      {
        source: '/admin/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
    ];
  },
};

export default nextConfig;
