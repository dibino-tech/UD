import type { NextConfig } from 'next';
import path from 'node:path';
const appDir = process.cwd();
const config: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: path.resolve(appDir, '../..'),
  transpilePackages: ['@repo/contracts'],
};
export default config;
