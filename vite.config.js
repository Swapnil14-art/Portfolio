import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Serves files from ./media at /media/* in dev and copies ./media to dist/media on build,
 * so replacing any video in media/ with the same filename updates the site automatically.
 */
function serveMediaFolderPlugin() {
  const mediaDir = path.resolve(__dirname, 'media');

  return {
    name: 'serve-media-folder',
    configureServer(server) {
      server.middlewares.use('/media', (req, res, next) => {
        const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
        const filePath = path.join(mediaDir, reqPath);
        if (!filePath.startsWith(mediaDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          return next();
        }
        const ext = path.extname(filePath).toLowerCase();
        const mime =
          ext === '.mp4' ? 'video/mp4' :
          ext === '.png' ? 'image/png' :
          ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' :
          ext === '.pdf' ? 'application/pdf' :
          'application/octet-stream';

        const stat = fs.statSync(filePath);
        const range = req.headers.range;
        if (range) {
          const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
          const start = parseInt(startStr, 10);
          const end = endStr ? parseInt(endStr, 10) : stat.size - 1;
          res.writeHead(206, {
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': end - start + 1,
            'Content-Type': mime
          });
          fs.createReadStream(filePath, { start, end }).pipe(res);
        } else {
          res.writeHead(200, {
            'Content-Length': stat.size,
            'Content-Type': mime
          });
          fs.createReadStream(filePath).pipe(res);
        }
      });
    },
    closeBundle() {
      const outMediaDir = path.resolve(__dirname, 'dist/media');
      if (!fs.existsSync(mediaDir)) return;
      const copySafe = (srcDir, destDir) => {
        fs.mkdirSync(destDir, { recursive: true });
        for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
          const srcPath = path.join(srcDir, entry.name);
          const destPath = path.join(destDir, entry.name);
          if (entry.isDirectory()) {
            copySafe(srcPath, destPath);
          } else {
            try {
              const sStat = fs.statSync(srcPath);
              if (fs.existsSync(destPath) && fs.statSync(destPath).size === sStat.size) continue;
              fs.copyFileSync(srcPath, destPath);
            } catch {
              // File locked by active preview server; keep existing copy
            }
          }
        }
      };
      copySafe(mediaDir, outMediaDir);
    }
  };
}

export default defineConfig({
  plugins: [serveMediaFolderPlugin()],
  server: {
    port: 5173,
    open: false
  },
  build: {
    outDir: 'dist'
  }
});
