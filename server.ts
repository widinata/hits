import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiApp } from './src/apiApp.ts';

export { createApiApp };

async function startStandaloneServer() {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const app = createApiApp();

  const distPath = path.resolve(__dirname, 'dist');
  const distIndexPath = path.join(distPath, 'index.html');
  const hasBuiltClient = fs.existsSync(distIndexPath);
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (process.env.NODE_ENV !== 'development' && hasBuiltClient);

  if (!isProduction) {
    const vitePromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: { middlewareMode: true },
          appType: 'spa',
        })
      )
      .catch((err) => {
        console.error('Vite dev middleware initialization failed:', err);
        return null;
      });
    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        if (!vite) {
          return res.status(503).send('Server frontend sedang disiapkan.');
        }
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else if (hasBuiltClient) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(distIndexPath);
    });
  } else {
    const publicPath = path.resolve(__dirname, 'public');
    if (fs.existsSync(publicPath)) {
      app.use(express.static(publicPath));
    }
    app.get('*', (_req, res) => {
      const rootHtml = path.resolve(__dirname, 'index.html');
      if (fs.existsSync(rootHtml)) {
        return res.sendFile(rootHtml);
      }
      return res.status(200).json({ ok: true, service: 'SimaPraktik' });
    });
  }

  const portArgIndex = process.argv.indexOf('--port');
  const cliPort =
    portArgIndex !== -1 && process.argv[portArgIndex + 1]
      ? Number(process.argv[portArgIndex + 1])
      : NaN;
  const envPort = Number(process.env.PORT);
  const PORT =
    Number.isFinite(cliPort) && cliPort > 0
      ? cliPort
      : Number.isFinite(envPort) && envPort > 0
      ? envPort
      : 3000;

  const httpServer = app.listen(PORT, '0.0.0.0', () => {
    console.log(`SimaPraktik server listening on http://0.0.0.0:${PORT}`);
  });

  httpServer.on('error', (err) => {
    console.error('HTTP server listen error:', err);
    process.exit(1);
  });

  const shutdown = () => {
    httpServer.close(() => {
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

const isServerlessRuntime = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const currentFilePath = fileURLToPath(import.meta.url);
const isDirectEntrypoint =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === currentFilePath;

if (!isServerlessRuntime && isDirectEntrypoint) {
  startStandaloneServer().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}
