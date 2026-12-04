import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
export default {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({
      pages: process.env.RELEASE_DIR || 'build',
      assets: process.env.RELEASE_DIR || 'build',
    }),
    files: { assets: process.env.BUILD_ASSETS_DIR || 'static' },
    prerender: {
      handleUnseenRoutes: 'ignore',
      crawl: false,
      ...(process.env.PRERENDER_ROUTES
        ? {
            entries: [
              ...JSON.parse(process.env.PRERENDER_ROUTES),
              '/sitemap.xml',
              '/feed.xml',
              '/robots.txt',
              '/__zeropress-404/',
            ],
          }
        : {}),
    },
  },
};
