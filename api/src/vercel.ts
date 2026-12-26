import express from 'express';
import { Pool } from 'pg';
import { createApp } from './app';
import { createAuthService } from './auth/authService';
import { loadConfig } from './config';
import { createLogger } from './lib/logger';
import { createRedisClient, RedisEventBus, RedisOrderQueue } from './queue/redis';
import { PostgresRepository } from './repositories/postgres';
import { createUploader } from './storage/uploads';
import { createServerlessWorker } from './worker/serverless';

/** Entry point untuk Vercel: tanpa app.listen(), cukup ekspor handler Express. */
const config = loadConfig();
const logger = createLogger(config.logLevel, { service: config.serviceName });
if (!config.databaseUrl) throw new Error('DATABASE_URL is required.');
if (!config.redisUrl) throw new Error('REDIS_URL is required.');

const url = new URL(config.databaseUrl);
url.searchParams.delete('sslmode');
const pool = new Pool({
  connectionString: url.toString(),
  max: 2,
  ssl: config.databaseSsl ? { rejectUnauthorized: false } : undefined,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 10_000,
});
pool.on('error', (error) => logger.error('postgres pool error', { error: error.message }));

const repo = new PostgresRepository({ connectionString: config.databaseUrl, ssl: config.databaseSsl, logger, max: 3 });
const redis = createRedisClient(config.redisUrl, logger, 'api-commands');
const worker = createServerlessWorker({ config, pool, redis, logger });

const queue = new RedisOrderQueue(redis, {
  queueKey: config.queueKey,
  heartbeatKey: config.workerHeartbeatKey,
  processedKey: config.processedKey,
  failedKey: config.failedKey,
  eventsChannel: config.eventsChannel,
});
// Tidak ada consumer terpisah, jadi stream tidak diisi.
queue.enqueue = async () => 'inline';

// Proses order segera setelah ditandai "queued".
const markQueued = repo.markOrderQueued.bind(repo);
repo.markOrderQueued = async (orderId, now) => {
  await markQueued(orderId, now);
  await worker.processOrder(orderId);
};

const uploader = createUploader(config, logger);
const app = createApp({
  config,
  repo,
  queue,
  events: new RedisEventBus(redis, config.redisUrl, config.eventsChannel, logger),
  auth: createAuthService(config, logger),
  // Disk Vercel read-only: upload hanya aktif kalau Supabase Storage dikonfigurasi.
  uploader: uploader.publicDir ? undefined : uploader,
  logger,
});

const server = express();
server.use((req, _res, next) => {
  const triggers = req.method === 'GET' && /^\/(health|api\/(status|orders\/|admin\/(orders|queue)))/.test(req.path);
  if (!triggers) return next();
  worker.tick().then(() => next(), next);
});
server.use(app);

export default server;
