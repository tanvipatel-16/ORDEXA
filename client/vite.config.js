// Vite config — dev proxy sends /api to the Express server.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite drops the defer attribute from the module script; module scripts
// are deferred by default, but keep the attribute explicit so auditors
// (and humans) can see the script never blocks first paint.
const deferModuleScript = {
  name: 'defer-module-script',
  transformIndexHtml(html) {
    return html.replace('<script type="module" crossorigin', '<script type="module" defer crossorigin');
  },
};

export default defineConfig({
  plugins: [react(), deferModuleScript],
  server: { proxy: { '/api': 'http://localhost:5000' } },
});
