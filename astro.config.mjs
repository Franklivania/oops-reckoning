import { defineConfig } from 'astro/config';

// Set SITE_URL when the domain is known, so share images get absolute links.
export default defineConfig({
  site: process.env.SITE_URL || undefined,
});
