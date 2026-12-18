import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Product version (package.json). Raise it on every update; it shows at the bottom of the side menu.
const pkg = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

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

// Dev server only: GET /__dash-refresh reruns scripts/dashboard-metrics.mjs so the dashboard's Refresh button
// shows live worktree state. Never part of a build.
function dashRefresh() {
  const root = path.dirname(fileURLToPath(import.meta.url));
  return {
    name: 'dash-refresh',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__dash-refresh', (req, res) => {
        execFile(process.execPath, ['scripts/dashboard-metrics.mjs'], { cwd: root }, (err, out) => {
          res.statusCode = err ? 500 : 200;
          res.end(err ? String(err.message) : out);
        });
      });
    },
  };
}

// Internal data that lives in public/ for the dev server must never ship: remove it from every build output.
function dropInternalFromBuild() {
  return {
    name: 'drop-internal-from-build',
    apply: 'build',
    closeBundle() {
      fs.rmSync(path.resolve('dist', 'dashboard-metrics.json'), { force: true });
    },
  };
}

export default defineConfig({
  plugins: [react(), demoPhotos(), dashRefresh(), dropInternalFromBuild()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: {
    host: true,
  },
});