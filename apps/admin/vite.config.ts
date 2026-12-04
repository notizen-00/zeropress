import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
const api = process.env.API_URL || `http://127.0.0.1:${process.env.PORT || 4000}`;
export default defineConfig({
  plugins: [sveltekit()],
  server: { proxy: { '/api': api, '/uploads': api } },
});
