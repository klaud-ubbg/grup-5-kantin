import { createApp } from './app';
import { createAuthService } from './auth/authService';
import { loadConfig } from './config';
import { createLogger } from './lib/logger';
import { createRedisClient, RedisEventBus, RedisOrderQueue } from './queue/redis';
import { PostgresRepository } from './repositories/postgres';
import { createUploader } from './storage/uploads';

/**
 * Production entry point for the Kantin Online API (Render Web Service, Docker).
 * Required env vars: DATABASE_URL, REDIS_URL, SUPABASE_URL, SUPABASE_ANON_KEY.
 */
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

  // DEMO_MODE=1 lets the Docker image run standalone with in-memory services.
  if (config.demoMode) {
    const { startDemo } = await import('./demo/server');
    await startDemo({ port: config.port, logLevel: config.logLevel });
    return;
  }

  if (!config.databaseUrl) throw new Error('DATABASE_URL is required (Supabase Postgres connection string).');
  if (!config.redisUrl) throw new Error('REDIS_URL is required (Upstash Redis TLS URL).');
  if (config.authMode === 'supabase' && (!config.supabaseUrl || !config.supabaseAnonKey)) {
    logger.warn('SUPABASE_URL / SUPABASE_ANON_KEY missing — admin endpoints will reject every token');
  }

  const repo = new PostgresRepository({ connectionString: config.databaseUrl, ssl: config.databaseSsl, logger });
  const redis = createRedisClient(config.redisUrl, logger, 'api-commands');
  const keys = {
    queueKey: config.queueKey,
    heartbeatKey: config.workerHeartbeatKey,
    processedKey: config.processedKey,
    failedKey: config.failedKey,
    eventsChannel: config.eventsChannel,
  };
  const queue = new RedisOrderQueue(redis, keys);
  const events = new RedisEventBus(redis, config.redisUrl, config.eventsChannel, logger);
  const auth = createAuthService(config, logger);
  const uploader = createUploader(config, logger);

  const app = createApp({ config, repo, queue, events, auth, uploader, logger });
  const server = app.listen(config.port, '0.0.0.0', () => {
    logger.info('Kantin API listening', {
      port: config.port,
      authMode: config.authMode,
      corsOrigins: config.corsOrigins,
      queueKey: config.queueKey,
      uploads: uploader.publicDir ? 'local-disk' : `supabase-storage:${config.storageBucket}`,
    });
  });

  let stopping = false;
  const shutdown = (signal: string) => {
    if (stopping) return;
    stopping = true;
    logger.info('shutting down', { signal });
    const force = setTimeout(() => process.exit(1), 10_000);
    force.unref();
    server.close(() => {
      void (async () => {
        try {
          await events.close?.();
          redis.disconnect();
          await repo.close?.();
        } finally {
          clearTimeout(force);
          process.exit(0);
        }
      })();
    });
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((error) => {
  console.error('Fatal startup error:', error);
  process.exit(1);
});
