import type { Server } from 'node:http';
import { Pool } from 'pg';
import { loadConfig } from './config';
import { createHealthServer } from './health';
import { createLogger } from './logger';
import { KantinWorker } from './worker';

function stripSslModeParam(connectionString: string): string {
  return connectionString
    .replace(/([?&])sslmode=[^&]*&?/i, (_match, prefix: string) => (prefix === '?' ? '?' : '&'))
    .replace(/\?&/, '?')
    .replace(/[?&]$/, '');
}

function loadDotEnv(): void {
  try {
    process.loadEnvFile('.env');
  } catch {
    /* no .env file — environment comes from the host (Render) */
  }
}

async function main() {
  loadDotEnv();
  const config = loadConfig();
  const logger = createLogger(config.logLevel, { service: config.serviceName });
  const startedAt = Date.now();

  if (!config.databaseUrl) throw new Error('DATABASE_URL is required (Supabase Postgres connection string).');
  if (!config.redisUrl) throw new Error('REDIS_URL is required (Upstash Redis TLS URL).');

  const url = stripSslModeParam(config.databaseUrl);
  const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const pool = new Pool({
    connectionString: url,
    max: 4,
    ssl: config.databaseSsl && !isLocal ? { rejectUnauthorized: false } : undefined,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 10_000,
    application_name: 'kantin-worker',
  });
  pool.on('error', (error) => logger.error('postgres pool error', { error: error.message }));

  const worker = new KantinWorker({ config, pool, logger });
  await worker.start();

  const healthServer: Server = createHealthServer({
    config,
    logger,
    startedAt,
    getWorkerInfo: () => worker.info(),
    checkDatabase: async () => {
      await pool.query('select 1');
    },
    checkRedis: async () => {
      await worker.pingRedis();
    },
  });

  await new Promise<void>((resolve, reject) => {
    healthServer.once('error', reject);
    healthServer.listen(config.port, '0.0.0.0', () => {
      healthServer.removeListener('error', reject);
      resolve();
    });
  });
  logger.info('worker health server listening', { port: config.port, health: `http://localhost:${config.port}/health` });

  let stopping = false;
  const shutdown = async (signal: string) => {
    if (stopping) return;
    stopping = true;
    logger.info('shutting down', { signal });
    const force = setTimeout(() => process.exit(1), 12_000);
    force.unref();
    try {
      await new Promise<void>((resolve) => healthServer.close(() => resolve()));
      await worker.stop();
      await pool.end();
    } catch (error) {
      logger.error('error during shutdown', { error: (error as Error).message });
    } finally {
      clearTimeout(force);
      process.exit(0);
    }
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

main().catch((error) => {
  console.error('Fatal worker startup error:', error);
  process.exit(1);
});
