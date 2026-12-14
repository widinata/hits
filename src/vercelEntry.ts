import type { Express, Request, Response } from 'express';

let cachedApp: Express | null = null;

async function getApiApp(): Promise<Express> {
  if (!cachedApp) {
    const { createApiApp } = await import('./apiApp.ts');
    cachedApp = createApiApp();
  }
  return cachedApp;
}

export default async function handler(req: Request, res: Response) {
  try {
    const app = await getApiApp();
    await new Promise<void>((resolve) => {
      res.once('finish', resolve);
      res.once('close', resolve);
      app(req, res);
    });
  } catch (error: any) {
    console.error('Vercel API handler initialization error:', error);
    if (!res.headersSent) {
      res.status(500).json({
        ok: false,
        message: error?.message || 'Gagal menginisialisasi fungsi API serverless.',
      });
    }
  }
}
