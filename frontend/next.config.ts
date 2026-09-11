import type { NextConfig } from 'next';
const config: NextConfig = {
  output: 'standalone',
  transpilePackages: ['@ein/contracts'],
  poweredByHeader: false,
};
export default config;
