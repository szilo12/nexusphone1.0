import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [react(), tailwindcss()],
    css: {
      lightningcss: {
        targets: { chrome: 80 << 16 },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      cssMinify: 'lightningcss' as const,
      // Keep the InstaSnap icon as a real file in production. In dev Vite
      // serves the SVG as a file, while the default production behaviour
      // inlined this small SVG into the JS bundle as a data URI. FiveM CEF
      // can render that differently. Returning false here guarantees that
      // dev and the FiveM build use the exact same SVG bytes.
      assetsInlineLimit: (filePath) => {
        if (filePath.replace(/\\/g, '/').endsWith('/src/assets/instasnap-icon.svg')) {
          return false;
        }
        return undefined;
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
