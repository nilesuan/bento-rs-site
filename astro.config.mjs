import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  site: 'https://bento-rs.dev',
  build: { format: 'directory' },
  devToolbar: { enabled: false },
  vite: { resolve: { dedupe: ['graphql'] } },
});
