import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev server only: serves the photos in ./demo-photos (a local folder, not in git) for the gallery
// demo (/#/gallery?demo=1). GET /__demo-photos/ lists them; /__demo-photos/<name> serves one.
// Never part of a build, so these photos can't be published by a deploy.
function demoPhotos() {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'demo-photos');
  const list = () => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort() : []);
  return {
    name: 'demo-photos',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__demo-photos', (req, res) => {
        const name = decodeURIComponent((req.url || '/').split('?')[0].replace(/^\//, ''));
        const files = list();
        if (!name) {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(files));
          return;
        }
        if (!files.includes(name)) {
          res.statusCode = 404;
          res.end();
          return;
        }
        res.setHeader('Content-Type', /\.png$/i.test(name) ? 'image/png' : /\.webp$/i.test(name) ? 'image/webp' : 'image/jpeg');
        fs.createReadStream(path.join(dir, name)).pipe(res);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), demoPhotos()],
  server: {
    host: true,
  },
});