import { randomBytes } from 'node:crypto';
import { hostname } from 'node:os';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

export interface WorkerConfig {
  nodeEnv: string;
  port: number;
  logLevel: LogLevel;
  serviceName: string;
  version: string;
  databaseUrl: string;
  databaseSsl: boolean;
  redisUrl: string;
  queueKey: string;
  consumerGroup: string;
  consumerName: string;
  heartbeatKey: string;
  processedKey: string;
  failedKey: string;
  eventsChannel: string;
  heartbeatIntervalMs: number;
  sweeperIntervalMs: number;
  overdueIntervalMs: number;
  outboxDelaySeconds: number;
  overdueMinutes: number;
  pendingIdleMs: number;
  pollBlockMs: number;
  telegramBotToken: string;
  telegramChatId: string;
}

const LOG_LEVELS: LogLevel[] = ['debug', 'info', 'warn', 'error', 'silent'];

function intFromEnv(value: string | undefined, fallback: number, min = 1): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed >= min ? parsed : fallback;
}

function parseLogLevel(value: string | undefined): LogLevel {
  const candidate = (value ?? 'info').toLowerCase() as LogLevel;
  return LOG_LEVELS.includes(candidate) ? candidate : 'info';
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): WorkerConfig {
  const consumerName =
    (env.CONSUMER_NAME ?? '').trim() || `worker-${hostname().split('.')[0]}-${randomBytes(2).toString('hex')}`;
  return {
    nodeEnv: env.NODE_ENV ?? 'development',
    port: intFromEnv(env.PORT, 8081),
    logLevel: parseLogLevel(env.LOG_LEVEL),
    serviceName: 'kantin-worker',
    version: env.APP_VERSION ?? '1.0.0',
    databaseUrl: (env.DATABASE_URL ?? '').trim(),
    databaseSsl: (env.DATABASE_SSL ?? 'true').toLowerCase() !== 'false',
    redisUrl: (env.REDIS_URL ?? '').trim(),
    queueKey: env.QUEUE_KEY ?? 'kantin:orders:jobs',
    consumerGroup: env.CONSUMER_GROUP ?? 'kitchen-workers',
    consumerName,
    heartbeatKey: env.HEARTBEAT_KEY ?? 'kantin:worker:heartbeat',
    processedKey: env.PROCESSED_KEY ?? 'kantin:worker:processed',
    failedKey: env.FAILED_KEY ?? 'kantin:worker:failed',
    eventsChannel: env.EVENTS_CHANNEL ?? 'kantin:orders:events',
    heartbeatIntervalMs: intFromEnv(env.HEARTBEAT_INTERVAL_MS, 15_000, 1000),
    sweeperIntervalMs: intFromEnv(env.SWEEPER_INTERVAL_MS, 10_000, 1000),
    overdueIntervalMs: intFromEnv(env.OVERDUE_INTERVAL_MS, 30_000, 5000),
    outboxDelaySeconds: intFromEnv(env.OUTBOX_DELAY_SECONDS, 8, 0),
    overdueMinutes: intFromEnv(env.OVERDUE_MINUTES, 10, 1),
    pendingIdleMs: intFromEnv(env.PENDING_IDLE_MS, 60_000, 5000),
    pollBlockMs: intFromEnv(env.POLL_BLOCK_MS, 5000, 500),
    telegramBotToken: (env.TELEGRAM_BOT_TOKEN ?? '').trim(),
    telegramChatId: (env.TELEGRAM_CHAT_ID ?? '').trim(),
  };
}
