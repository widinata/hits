import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.ts';

const { Pool } = pg;

declare global {
  var _postgresPool: pg.Pool | undefined;
}

function sanitizeConnectionString(raw?: string): string | undefined {
  if (!raw) return undefined;
  let value = raw.trim();
  if (value.startsWith('DATABASE_URL=')) {
    value = value.slice('DATABASE_URL='.length).trim();
  }
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }
  return value || undefined;
}

export function getConfiguredDatabaseUrl(): string | undefined {
  return (
    sanitizeConnectionString(process.env.DATABASE_URL) ||
    sanitizeConnectionString(process.env.POSTGRES_URL) ||
    sanitizeConnectionString(process.env.POSTGRES_PRISMA_URL)
  );
}

export function getDatabaseConfigSummary() {
  const databaseUrl = getConfiguredDatabaseUrl();
  const hasSqlHost = Boolean(process.env.SQL_HOST?.trim());
  let hostPreview: string | null = null;
  let validUrlFormat = false;

  if (databaseUrl) {
    try {
      const parsed = new URL(databaseUrl);
      hostPreview = parsed.hostname || null;
      validUrlFormat = Boolean(parsed.hostname);
    } catch {
      validUrlFormat = false;
    }
  } else if (hasSqlHost) {
    hostPreview = process.env.SQL_HOST?.trim() || null;
    validUrlFormat = true;
  }

  return {
    configured: Boolean(databaseUrl || hasSqlHost),
    mode: databaseUrl ? 'database_url' : hasSqlHost ? 'cloud_sql' : 'unconfigured',
    validUrlFormat,
    hostPreview,
  };
}

function extractPgErrorInfo(error: unknown): { code?: string; message: string } {
  let current: any = error;
  let code: string | undefined;
  let message = '';
  for (let depth = 0; depth < 4 && current; depth++) {
    if (!code && typeof current.code === 'string' && current.code) {
      code = current.code;
    }
    if (typeof current.message === 'string' && current.message) {
      message = current.message;
    }
    current = current.cause;
  }
  return { code, message };
}

export function diagnoseDatabaseError(error: unknown): string {
  const cfg = getDatabaseConfigSummary();
  if (!cfg.configured) {
    return 'DATABASE_URL belum diatur di Environment Variables Vercel.';
  }
  if (cfg.mode === 'database_url' && !cfg.validUrlFormat) {
    return 'Format DATABASE_URL di Environment Variables tidak valid.';
  }

  const { code, message } = extractPgErrorInfo(error);
  if (code === '42P01' || /relation\s+"[^"]+"\s+does\s+not\s+exist/i.test(message)) {
    return 'Tabel database belum dibuat di Neon. Jalankan "npm run db:push" menggunakan DATABASE_URL Neon Anda.';
  }
  if (code === '28P01' || /password authentication failed/i.test(message)) {
    return 'Autentikasi PostgreSQL gagal. Periksa username/password DATABASE_URL Neon di Vercel.';
  }
  if (code === '3D000' || /database\s+"[^"]+"\s+does\s+not\s+exist/i.test(message)) {
    return 'Nama database pada DATABASE_URL tidak ditemukan di server PostgreSQL.';
  }
  if (code === 'ECONNREFUSED') {
    return 'Koneksi ke database ditolak (ECONNREFUSED). Pastikan DATABASE_URL di Vercel sudah benar.';
  }
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') {
    return 'Host database pada DATABASE_URL tidak dapat dijangkau (ENOTFOUND).';
  }
  if (code === 'ETIMEDOUT' || /timeout/i.test(message)) {
    return 'Koneksi ke server database timeout. Coba ulangi beberapa saat lagi.';
  }
  return code
    ? `Koneksi database gagal (${code}). Periksa konfigurasi DATABASE_URL dan skema tabel.`
    : 'Database initialization failed. Please try again later.';
}

export async function resetDatabasePool() {
  if (global._postgresPool) {
    try {
      await global._postgresPool.end();
    } catch {}
    global._postgresPool = undefined;
  }
}

export const createPool = () => {
  if (!global._postgresPool) {
    const databaseUrl = getConfiguredDatabaseUrl();
    const maxConnections = process.env.VERCEL ? 3 : 5;

    global._postgresPool = databaseUrl
      ? new Pool({
          connectionString: databaseUrl,
          ssl: { rejectUnauthorized: false },
          max: maxConnections,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 10000,
        })
      : new Pool({
          host: process.env.SQL_HOST,
          user: process.env.SQL_USER,
          password: process.env.SQL_PASSWORD,
          database: process.env.SQL_DB_NAME,
          max: maxConnections,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 10000,
        });

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
      global._postgresPool = undefined;
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export async function checkDatabaseHealth() {
  const cfg = getDatabaseConfigSummary();
  if (!cfg.configured) {
    return {
      ...cfg,
      connected: false,
      tablesReady: false,
      errorCode: 'MISSING_DATABASE_URL',
      errorMessage: 'DATABASE_URL belum diatur di Environment Variables.',
    };
  }
  try {
    await pool.query('SELECT 1');
    const tableCheck = await pool.query<{ users_table: string | null }>(
      "SELECT to_regclass('public.users') AS users_table"
    );
    const tablesReady = Boolean(tableCheck.rows[0]?.users_table);
    return {
      ...cfg,
      connected: true,
      tablesReady,
      errorCode: tablesReady ? null : 'TABLES_NOT_PUSHED',
      errorMessage: tablesReady
        ? null
        : 'Tabel database belum dibuat (jalankan npm run db:push).',
    };
  } catch (error) {
    const { code } = extractPgErrorInfo(error);
    return {
      ...cfg,
      connected: false,
      tablesReady: false,
      errorCode: code || 'DB_ERROR',
      errorMessage: diagnoseDatabaseError(error),
    };
  }
}

export const db = drizzle(pool, { schema });
