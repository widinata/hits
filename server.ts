import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiApp } from './src/apiApp.ts';
import { executeDailyCronSweepDb } from './src/db/mutations.ts';
import { shouldRunScheduledDailySweep } from './src/lib/cronScheduler.ts';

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
    if (!process.env.DISABLE_HMR) {
      process.env.DISABLE_HMR = 'true';
    }
    if (process.env.DISABLE_HMR === 'true') {
      // Vite 6 client still opens a WebSocket to port 24678 in middlewareMode even when hmr: false & ws: false.
      // Serve a WebSocket-free shim that preserves CSS injection (updateStyle/removeStyle) and HMR hooks.
      app.get('/@vite/client', (_req, res) => {
        res
          .type('application/javascript')
          .set('Cache-Control', 'no-store')
          .send(
            [
              'const sheetsMap = new Map();',
              'export function updateStyle(id, content) {',
              '  let style = sheetsMap.get(id);',
              '  if (!style) {',
              '    style = document.createElement("style");',
              '    style.setAttribute("type", "text/css");',
              '    style.setAttribute("data-vite-dev-id", id);',
              '    style.textContent = content;',
              '    document.head.appendChild(style);',
              '  } else if (style.textContent !== content) {',
              '    style.textContent = content;',
              '  }',
              '  sheetsMap.set(id, style);',
              '}',
              'export function removeStyle(id) {',
              '  const style = sheetsMap.get(id);',
              '  if (style) {',
              '    style.remove();',
              '    sheetsMap.delete(id);',
              '  }',
              '}',
              'export function createHotContext() {',
              '  return {',
              '    data: {},',
              '    accept() {},',
              '    acceptExports() {},',
              '    dispose() {},',
              '    prune() {},',
              '    invalidate() {},',
              '    on() {},',
              '    off() {},',
              '    send() {},',
              '  };',
              '}',
              'export function injectQuery(url, queryToInject) {',
              '  if (!url || (url[0] !== "." && url[0] !== "/")) return url;',
              '  const hashIdx = url.indexOf("#");',
              '  const hash = hashIdx === -1 ? "" : url.slice(hashIdx);',
              '  const base = hashIdx === -1 ? url : url.slice(0, hashIdx);',
              '  const qIdx = base.indexOf("?");',
              '  const pathname = qIdx === -1 ? base : base.slice(0, qIdx);',
              '  const query = qIdx === -1 ? "" : base.slice(qIdx + 1);',
              '  return `${pathname}?${queryToInject}${query ? `&${query}` : ""}${hash}`;',
              '}',
              'export class ErrorOverlay extends HTMLElement {}',
            ].join('\n')
          );
      });
    }
    const vitePromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: { middlewareMode: true, hmr: false, ws: false },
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

  let lastSweepWitaDate: string | null = null;
  let cronRunning = false;

  const triggerBackgroundSweep = async (markDate: string | null) => {
    if (cronRunning) return;
    cronRunning = true;
    try {
      const result = await executeDailyCronSweepDb('node-scheduler');
      if (markDate) {
        lastSweepWitaDate = markDate;
      }
      if ((result.count ?? 0) > 0) {
        console.log(`[cron-daily-sweep] ${result.message}`);
      }
    } catch (err) {
      console.error('[cron-daily-sweep] Gagal menjalankan jadwal otomatis:', err);
    } finally {
      cronRunning = false;
    }
  };

  // Run one catch-up sweep 8s after server startup, then check every 60s for 00:05 WITA
  const bootSweepTimer = setTimeout(() => {
    const check = shouldRunScheduledDailySweep({ lastSweepWitaDate });
    void triggerBackgroundSweep(check.witaDate);
  }, 8000);

  const dailyCronTimer = setInterval(() => {
    const check = shouldRunScheduledDailySweep({ lastSweepWitaDate });
    if (check.shouldRun) {
      void triggerBackgroundSweep(check.witaDate);
    }
  }, 60 * 1000);

  const shutdown = () => {
    clearTimeout(bootSweepTimer);
    clearInterval(dailyCronTimer);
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
