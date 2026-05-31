import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    'localhost:3000',
    '127.0.0.1:3000',
    '192.168.0.106',
    '192.168.0.106:3000',
    '192.168.1.106',
    '192.168.1.106:3000',
    '*'
  ],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'hqbkxoetpfcgteoqjykz.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
};

export default nextConfig;
