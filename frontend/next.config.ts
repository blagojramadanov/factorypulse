import type { NextConfig } from 'next';
import { getSecurityHeaders } from './src/lib/security-headers';

const nextConfig: NextConfig = {
  poweredByHeader: false, // visitors do not need to know the framework
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  async headers() {
    const isDev = process.env.NODE_ENV === 'development';
    return [
      {
        source: '/(.*)', // every page and file
        headers: getSecurityHeaders(process.env.NEXT_PUBLIC_BACKEND_URL, isDev),
      },
    ];
  },
};

export default nextConfig;
