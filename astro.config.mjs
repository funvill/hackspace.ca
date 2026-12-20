// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://hackspace.ca',
  trailingSlash: 'always',
  build: { format: 'directory' },
});
