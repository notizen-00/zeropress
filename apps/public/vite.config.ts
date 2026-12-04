import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
export default defineConfig({
  plugins: [
    sveltekit(),
    ...(process.env.THEME_DEV_SNAPSHOT
      ? [
          {
            name: 'theme-preview-reload',
            configureServer(server: any) {
              server.watcher.add(process.env.THEME_DEV_SNAPSHOT!);
              server.watcher.on('change', (path: string) => {
                if (
                  path.replaceAll('\\', '/') ===
                  process.env.THEME_DEV_SNAPSHOT!.replaceAll('\\', '/')
                )
                  server.ws.send({ type: 'full-reload' });
              });
            },
          },
        ]
      : []),
  ],
});
